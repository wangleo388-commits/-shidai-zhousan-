const postgres = require('postgres');

const url =
  process.env.DB_URL ||
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

const PREFIX = 'xmyz03';
const FROM = 1;
const TO = 53;
const MAX_USES = 3;

const codes = [];
for (let i = FROM; i <= TO; i += 1) {
  codes.push(PREFIX + String(i).padStart(2, '0'));
}

(async () => {
  const sql = postgres(url, { max: 1, connect_timeout: 15, onnotice: () => {} });
  try {
    let inserted = 0;
    let updated = 0;
    for (const code of codes) {
      const res = await sql`
        insert into invite_code (code, max_uses, used_count, active, note, _created_at, _updated_at)
        values (${code}, ${MAX_USES}, 0, true, '班级邀请码 · 每人可用3次', now(), now())
        on conflict (code) do update
          set max_uses = ${MAX_USES}, active = true, _updated_at = now()
        returning (xmax = 0) as is_insert`;
      if (res[0] && res[0].is_insert) inserted += 1;
      else updated += 1;
    }
    const rows = await sql`
      select code, max_uses, used_count, active
      from invite_code
      where code like ${PREFIX + '%'}
      order by code`;
    console.log(`新增 ${inserted} 条，更新 ${updated} 条，共 ${rows.length} 条可用码`);
    console.log(rows.map((r) => r.code).join(' '));
  } catch (e) {
    console.log('FAILED:', e.message);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
})();
