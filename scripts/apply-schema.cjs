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
  const sql = postgres(url, {
    max: 1,
    prepare: false,
    connect_timeout: 15,
    onnotice: () => {},
  });
  let ok = 0;
  try {
    for (const stmt of statements) {
      await sql.unsafe(stmt);
      ok += 1;
    }
    console.log(`applied ${ok}/${statements.length} statements`);
    const rows = await sql`
      select table_name from information_schema.tables
      where table_schema='public'
        and table_name in ('app_user','article','subjournal','invite_code','pen_name','announcement','site_setting','article_comment','article_like','article_view','admin_permission','admin_audit_log','login_record','activity','activity_award','site_background_image','subjournal_editor')
      order by 1`;
    console.log('business tables =', rows.length);
    console.log(rows.map((r) => r.table_name).join(', '));
  } catch (e) {
    console.log('FAILED at statement', ok + 1, ':', e.message);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
})();
