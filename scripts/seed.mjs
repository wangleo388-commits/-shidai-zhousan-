import { randomBytes, scryptSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

/**
 * 一键初始化数据库：
 *   node scripts/seed.mjs --schema          # 只建表
 *   node scripts/seed.mjs                   # 建表 + 创建超管 + 初始邀请码
 *
 * 环境变量：
 *   DATABASE_URL   必填，PostgreSQL 连接串
 *   DATABASE_SSL   'true' 时启用 ssl（云数据库一般需要）
 *   ADMIN_USERNAME 默认 admin
 *   ADMIN_PASSWORD 默认会自动生成随机密码并打印
 *   ADMIN_NICKNAME 默认 站长
 *   INVITE_CODE    默认 SHIDAI2026，可用 100 次
 */

const args = new Set(process.argv.slice(2));
const schemaOnly = args.has('--schema');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('缺少 DATABASE_URL 环境变量');
  process.exit(1);
}

const sql = postgres(connectionString, {
  max: 1,
  prepare: false,
  onnotice: () => {},
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function randomPassword() {
  return randomBytes(9).toString('base64url');
}

async function applySchema() {
  const file = join(process.cwd(), 'drizzle', '0000_init.sql');
  const text = readFileSync(file, 'utf8');
  const statements = text
    .split('--> statement-breakpoint')
    .map((part) => part.trim())
    .filter(Boolean);
  console.log(`应用建表脚本：${statements.length} 条语句`);
  for (const statement of statements) {
    await sql.unsafe(statement);
  }
  console.log('✓ 建表完成');
}

async function seedAdmin() {
  const username = process.env.ADMIN_USERNAME || 'admin';
  const nickname = process.env.ADMIN_NICKNAME || '站长';
  const password = process.env.ADMIN_PASSWORD || randomPassword();

  const existing = await sql`
    select id from app_user where username = ${username} limit 1
  `;

  if (existing.length > 0) {
    console.log(`✓ 管理员 ${username} 已存在，跳过创建`);
  } else {
    await sql`
      insert into app_user (
        username, password_hash, nickname, role, email,
        account_type, status, reject_reason, theme,
        reviewed_by_name, contact_info, show_email, show_contact
      ) values (
        ${username}, ${hashPassword(password)}, ${nickname}, 'admin', '',
        'creator', 'approved', '', 'default',
        '', '', true, true
      )
    `;
    console.log(`✓ 管理员账号：${username} / ${password}`);
    console.log('  ⚠️ 请立刻登录后修改密码');
  }

  const code = process.env.INVITE_CODE || 'SHIDAI2026';
  const invite = await sql`select id from invite_code where code = ${code} limit 1`;
  if (invite.length === 0) {
    await sql`
      insert into invite_code (code, max_uses, used_count, active, note)
      values (${code}, 100, 0, true, '初始邀请码')
    `;
    console.log(`✓ 初始邀请码：${code}（可用 100 次）`);
  } else {
    console.log(`✓ 邀请码 ${code} 已存在，跳过`);
  }
}

try {
  if (!schemaOnly) {
    const tables = await sql`
      select table_name from information_schema.tables
      where table_schema = 'public' and table_name = 'app_user'
    `;
    if (tables.length === 0) {
      await applySchema();
    } else {
      console.log('✓ 检测到表结构已存在，跳过建表');
    }
  } else {
    await applySchema();
  }

  if (!schemaOnly) {
    await seedAdmin();
  }
  console.log('\n✅ 数据库初始化完成');
} catch (error) {
  console.error('数据库初始化失败：', error);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
