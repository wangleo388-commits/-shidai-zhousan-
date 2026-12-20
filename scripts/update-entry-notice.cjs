const postgres = require('postgres');

const schedule =
  '站点开放时间（每天）：\n' +
  '早上 6:00 – 7:30\n' +
  '9:00 – 10:00\n' +
  '11:00 – 14:00\n' +
  '17:00 – 19:00\n' +
  '22:00 – 次日 2:00\n' +
  '其余时段站点会休眠，网页打不开是正常的；请在上面这些时间段访问、投稿。';

(async () => {
  const sql = postgres('postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres', { ssl: false });
  const rows = await sql`select value from site_setting where key='entry_notice'`;
  const current = JSON.parse(rows[0].value);
  let content = String(current.content || '');
  if (!content.includes('站点开放时间')) {
    const marker = '本网站GitHub贡献者';
    const idx = content.indexOf(marker);
    content = idx >= 0
      ? content.slice(0, idx) + schedule + '\n\n' + content.slice(idx)
      : content + '\n\n' + schedule;
  }
  const next = {
    enabled: current.enabled !== false,
    title: current.title || '欢迎来到三班班级杂志《时代周三》',
    content,
    version: Number(current.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  };
  await sql`update site_setting set value=${JSON.stringify(next)}, _updated_at=now() where key='entry_notice'`;
  const after = await sql`select value from site_setting where key='entry_notice'`;
  console.log(after[0].value);
  await sql.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
