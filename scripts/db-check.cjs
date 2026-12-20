const postgres = require('postgres');

const url =
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

(async () => {
  const sql = postgres(url, { max: 1, connect_timeout: 15 });
  try {
    const [info] = await sql`select current_database() as db`;
    console.log('connected, database =', info.db);
    const [cnt] = await sql`
      select count(*)::int as c
      from information_schema.tables
      where table_schema = 'public'`;
    console.log('public tables =', cnt.c);
    const rows = await sql`
      select table_name from information_schema.tables
      where table_schema = 'public' order by table_name`;
    console.log('tables:', rows.map((r) => r.table_name).join(', ') || '(none)');
  } catch (e) {
    console.log('ERROR:', e.message);
  } finally {
    await sql.end({ timeout: 5 });
  }
})();
