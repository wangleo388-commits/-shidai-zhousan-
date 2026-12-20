const postgres = require('postgres');

const url =
  process.env.DB_URL ||
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

(async () => {
  const sql = postgres(url, { max: 1, connect_timeout: 15 });
  try {
    const tables = await sql`
      select table_name from information_schema.tables
      where table_schema='public' order by 1`;
    console.log('table count =', tables.length);
    console.log(tables.map((r) => r.table_name).join(', '));

    for (const t of ['app_user', 'invite_code', 'article', 'subjournal']) {
      try {
        const [r] = await sql.unsafe(`select count(*)::int as c from "${t}"`);
        console.log(`${t} rows = ${r.c}`);
      } catch (e) {
        console.log(`${t} ERROR: ${e.message}`);
      }
    }
  } catch (e) {
    console.log('FATAL:', e.message);
  } finally {
    await sql.end({ timeout: 5 });
  }
})();
