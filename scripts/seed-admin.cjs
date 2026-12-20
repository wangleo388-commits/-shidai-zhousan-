const { randomBytes, scryptSync } = require('node:crypto');
const postgres = require('postgres');

const url =
  process.env.DB_URL ||
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

const username = 'admin';
const nickname = '站长';
const password = process.env.SEED_ADMIN_PASSWORD || 'Shidai2026';
const inviteCode = 'SHIDAI2026';

const salt = randomBytes(16).toString('hex');
const hash = scryptSync(password, salt, 64).toString('hex');
const passwordHash = `${salt}:${hash}`;

(async () => {
  const sql = postgres(url, { max: 1, connect_timeout: 15, onnotice: () => {} });
  try {
    const [existing] = await sql`
      select id, username from app_user where username = ${username} limit 1`;
    if (existing) {
      await sql`
        update app_user
        set password_hash = ${passwordHash}, role = 'admin', status = 'approved'
        where id = ${existing.id}`;
      console.log('admin existed, password reset to the new one');
    } else {
      await sql`
        insert into app_user (
          username, password_hash, nickname, role, email,
          account_type, status, reject_reason, theme,
          reviewed_by_name, contact_info, show_email, show_contact
        ) values (
          ${username}, ${passwordHash}, ${nickname}, 'admin', '',
          'creator', 'approved', '', 'default',
          '', '', true, true
        )`;
      console.log('admin created');
    }

    await sql`
      insert into invite_code (code, max_uses, used_count, active, note)
      values (${inviteCode}, 100, 0, true, '初始邀请码')
      on conflict (code) do nothing`;

    const [u] = await sql`
      select count(*)::int as c from app_user`;
    const [i] = await sql`
      select count(*)::int as c from invite_code`;
    console.log('app_user rows =', u.c, '| invite_code rows =', i.c);
    console.log('login:', username, '/', password);
  } catch (e) {
    console.log('FAILED:', e.message);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
})();
