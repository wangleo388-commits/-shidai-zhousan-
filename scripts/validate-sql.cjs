const fs = require('fs');
const path = require('path');
const postgres = require('postgres');

const url =
  process.env.DB_URL ||
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

const sqlPath = path.join(__dirname, '..', 'drizzle', '0000_init.sql');
const statements = fs
  .readFileSync(sqlPath, 'utf8')
  .split('--> statement-breakpoint')
  .map((s) => s.trim())
  .filter(Boolean);

(async () => {
  const sql = postgres(url, { max: 1, prepare: false, connect_timeout: 15 });
  let ok = 0;
  try {
    await sql.unsafe('BEGIN');
    for (const [i, stmt] of statements.entries()) {
      try {
        await sql.unsafe(stmt);
        ok += 1;
      } catch (e) {
        console.log(`FAIL at #${i + 1}: ${e.message}`);
        console.log(stmt.slice(0, 300));
        throw e;
      }
    }
    const [{ c }] = await sql.unsafe(
      "select count(*)::int as c from information_schema.tables where table_schema='public' and table_name in ('app_user','article','subjournal','invite_code')",
    );
    console.log(`all ${ok}/${statements.length} statements OK (rolled back), key tables visible:`, c);
  } catch (e) {
    console.log('VALIDATION FAILED:', e.message);
    process.exitCode = 1;
  } finally {
    await sql.unsafe('ROLLBACK').catch(() => {});
    await sql.end({ timeout: 5 });
  }
})();
