const fs = require('fs');
const path = require('path');
const postgres = require('postgres');

const url =
  process.env.DB_URL ||
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

const statements = fs
  .readFileSync(path.join(__dirname, '..', 'drizzle', '0000_init.sql'), 'utf8')
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter(Boolean);

(async () => {
  const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 15 });
  try {
    await sql.unsafe('BEGIN');
    for (const stmt of statements) await sql.unsafe(stmt);

    await sql`
      insert into app_user (
        username, password_hash, nickname, role, email,
        account_type, status, reject_reason, theme,
        reviewed_by_name, contact_info, show_email, show_contact
      ) values (
        'admin', 'salt:hash', '站长', 'admin', '',
        'creator', 'approved', '', 'default',
        '', '', true, true
      )
    `;
    await sql`
      insert into invite_code (code, max_uses, used_count, active, note)
      values ('SHIDAI2026', 100, 0, true, '初始邀请码')
      on conflict (code) do nothing
    `;
    const [row] = await sql`select count(*)::int as c from app_user`;
    console.log('admin insert OK, app_user rows =', row.c);
  } catch (e) {
    console.log('FAILED:', e.message);
    process.exitCode = 1;
  } finally {
    await sql.unsafe('ROLLBACK').catch(() => {});
    await sql.end({ timeout: 5 });
  }
})();
