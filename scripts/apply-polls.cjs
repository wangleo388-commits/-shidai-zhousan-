const fs = require('fs');
const path = require('path');
const postgres = require('postgres');

const url =
  process.env.DB_URL ||
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

const raw = fs.readFileSync(
  path.join(__dirname, '..', 'drizzle', '0001_polls.sql'),
  'utf8',
);

// DO $$ ... $$ 内部含分号，按整段切分需要保护块；这里按 ";" 在语句边界切。
const statements = raw
  .split(/;\s*\n(?=(?:CREATE|DO|ALTER|COMMENT))/i)
  .map((s) => s.trim())
  .filter(Boolean)
  .map((s) => (s.endsWith(';') ? s : `${s};`));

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
    const rows = await sql`
      select table_name from information_schema.tables
      where table_schema='public'
        and table_name in ('poll','poll_option','poll_vote','poll_request')
      order by 1`;
    console.log(`applied ${ok}/${statements.length} statements`);
    console.log(rows.map((r) => r.table_name).join(', '));
  } catch (e) {
    console.log('FAILED at statement', ok + 1, ':', e.message);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
})();
