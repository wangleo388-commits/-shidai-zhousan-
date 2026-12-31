import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

import type { LoggerService } from '@nestjs/common';

const SCHEMA_FILE = 'drizzle/0000_init.sql';

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

/**
 * 容器首次启动时自动建表 + 创建超管。
 * 这样部署时不需要从外部连数据库跑脚本，Sealos / Render 这类平台的内网库也能直接用。
 * 想关掉：AUTO_MIGRATE=false
 */
export async function runAutoMigrate(
  connectionString: string,
  logger: LoggerService,
): Promise<void> {
  if (process.env.AUTO_MIGRATE === 'false') {
    logger.log('AUTO_MIGRATE=false，跳过自动建表');
    return;
  }

  const sql = postgres(connectionString, {
    max: 1,
    prepare: false,
    onnotice: () => {},
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
  });

  try {
    const existing = await sql`
      select to_regclass('public.app_user') as exists
    `;
    const hasTable = Boolean(existing[0]?.exists);

    if (!hasTable) {
      const file = join(process.cwd(), SCHEMA_FILE);
      if (!existsSync(file)) {
        logger.warn(`未找到建表脚本 ${SCHEMA_FILE}，跳过建表`);
        return;
      }
      const statements = readFileSync(file, 'utf8')
        .split('--> statement-breakpoint')
        .map((part) => part.trim())
        .filter(Boolean);

      for (const statement of statements) {
        await sql.unsafe(statement);
      }
      logger.log(`✓ 数据库建表完成（${statements.length} 条语句）`);
    }

    // 上传图片二进制持久化表：防止容器换镜像/重启后 uploads 目录文件丢失
    await sql`
      create table if not exists uploaded_file (
        name text primary key,
        mime_type text not null,
        data bytea not null,
        created_at timestamptz not null default now()
      )
    `;

    // 活动报名 / 管理员创作者申请表
    await sql`
      create table if not exists activity_signup (
        id uuid primary key default gen_random_uuid(),
        activity_id uuid not null references activity(id) on delete cascade,
        user_id uuid not null references app_user(id) on delete cascade,
        apply_role varchar(20) not null default 'participant',
        note text not null default '',
        _created_at timestamptz(3) not null default current_timestamp,
        _updated_at timestamptz(3) not null default current_timestamp,
        unique (activity_id, user_id)
      )
    `;
    await sql`
      create index if not exists idx_activity_signup_activity
      on activity_signup(activity_id)
    `;

    // 《时代周三》总刊期：管理员从各子刊选择文章并上传 PDF
    await sql`
      create table if not exists journal_issue (
        id uuid primary key default gen_random_uuid(),
        issue_no integer not null unique,
        title varchar(200) not null,
        description text not null default '',
        pdf_name text references uploaded_file(name) on delete set null,
        pdf_original_name varchar(255) not null default '',
        pdf_size integer not null default 0,
        status varchar(20) not null default 'published',
        published_at timestamptz(3) not null default current_timestamp,
        _created_at timestamptz(3) not null default current_timestamp,
        _updated_at timestamptz(3) not null default current_timestamp
      )
    `;
    await sql`
      create table if not exists journal_issue_article (
        id uuid primary key default gen_random_uuid(),
        issue_id uuid not null references journal_issue(id) on delete cascade,
        article_id uuid not null references article(id) on delete cascade,
        sort_order integer not null default 0,
        _created_at timestamptz(3) not null default current_timestamp,
        unique (issue_id, article_id)
      )
    `;
    await sql`
      create index if not exists idx_journal_issue_article_issue
      on journal_issue_article(issue_id, sort_order)
    `;
    await sql`
      create index if not exists idx_journal_issue_article_article
      on journal_issue_article(article_id)
    `;

    // 虚拟用户（后台模拟浏览/点赞用，前台不可见）
    await sql`
      alter table app_user
      add column if not exists is_virtual boolean not null default false
    `;
    await sql`
      create index if not exists idx_app_user_virtual
      on app_user(is_virtual)
    `;

    // 记录注册时使用的邀请码，便于后台核对
    await sql`
      alter table app_user
      add column if not exists invite_code varchar(50) not null default ''
    `;

    // 评论支持子评论（回复）
    await sql`
      alter table article_comment
      add column if not exists parent_id uuid
    `;
    await sql`
      create index if not exists idx_article_comment_parent
      on article_comment(parent_id)
    `;
    await sql`
      create table if not exists virtual_article_plan (
        article_id uuid primary key references article(id) on delete cascade,
        target_views integer not null default 0,
        target_likes integer not null default 0,
        views_done integer not null default 0,
        likes_done integer not null default 0,
        next_like_at timestamptz(3) not null default current_timestamp,
        next_revisit_at timestamptz(3) not null default current_timestamp,
        _created_at timestamptz(3) not null default current_timestamp,
        _updated_at timestamptz(3) not null default current_timestamp
      )
    `;

    // 站内消息通知（点赞通知不含点赞人、评论通知、官方推送与私信）
    await sql`
      create table if not exists notification (
        id uuid primary key default gen_random_uuid(),
        user_id uuid not null references app_user(id) on delete cascade,
        type varchar(20) not null,
        title varchar(200) not null,
        content text not null default '',
        article_id uuid references article(id) on delete set null,
        is_read boolean not null default false,
        _created_at timestamptz(3) not null default current_timestamp
      )
    `;
    await sql`
      create index if not exists idx_notification_user_created
      on notification(user_id, _created_at)
    `;
    await sql`
      create index if not exists idx_notification_user_unread
      on notification(user_id, is_read)
    `;

    // 网站访问日志（记录 IP / 账号 / 访问路径，仅超级管理员后台可见）
    await sql`
      create table if not exists site_access_log (
        id uuid primary key default gen_random_uuid(),
        ip varchar(64) not null,
        user_id uuid references app_user(id) on delete set null,
        path varchar(255) not null default '/',
        user_agent varchar(300) not null default '',
        _created_at timestamptz(3) not null default current_timestamp
      )
    `;
    await sql`
      create index if not exists idx_site_access_log_created
      on site_access_log(_created_at)
    `;
    await sql`
      create index if not exists idx_site_access_log_user
      on site_access_log(user_id, _created_at)
    `;

    // 元旦十天窗口内仍处待审的文章，服务重启时兜底自动通过（12/31～1/9 北京时间）
    await sql`
      update article
      set status = 'approved',
          approved_at = current_timestamp,
          reviewed_at = current_timestamp,
          reviewed_by_name = '系统自动通过（元旦活动）',
          reject_reason = '',
          _updated_at = current_timestamp
      where status = 'pending'
        and _created_at >= '2026-12-31 00:00:00+08'::timestamptz
        and _created_at < '2027-01-10 00:00:00+08'::timestamptz
    `;

    const [{ count }] = await sql`
      select count(*)::int as count from app_user
    `;

    if (count === 0) {
      const username = process.env.ADMIN_USERNAME || 'admin';
      const nickname = process.env.ADMIN_NICKNAME || '站长';
      const password =
        process.env.ADMIN_PASSWORD || randomBytes(9).toString('base64url');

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

      const inviteCode = process.env.INVITE_CODE || 'SHIDAI2026';
      await sql`
        insert into invite_code (code, max_uses, used_count, active, note)
        values (${inviteCode}, 100, 0, true, '初始邀请码')
        on conflict (code) do nothing
      `;

      logger.log('==============================================');
      logger.log(`  初始化完成，请立刻记录并修改密码`);
      logger.log(`  管理员账号：${username}`);
      logger.log(`  管理员密码：${password}`);
      logger.log(`  初始邀请码：${inviteCode}`);
      logger.log('==============================================');
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}
