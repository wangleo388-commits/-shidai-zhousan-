const postgres = require('postgres');
const contact = [
  '· 站内：登录后在本站公告下方留言，或直接给管理员账号「时代周三」发私信；',
  '· 邮箱：13696962519@163.com（主题请写「时代周三 + 事由」）；',
  '· 投稿：注册创作账户后在「写作」页提交，标题注明所属子刊。',
  '',
  '编辑部一般每周三晚统一查看，急事请优先发邮件。'
].join('\n');
(async () => {
  const sql = postgres('postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres', { ssl: false });
  await sql`update site_setting set value=${contact}, _updated_at=now() where key='contact_content'`;
  await sql`delete from poll_vote where poll_id in (select id from poll where title='本期子刊封面选哪张？')`;
  await sql`delete from poll_option where poll_id in (select id from poll where title='本期子刊封面选哪张？')`;
  await sql`delete from poll where title='本期子刊封面选哪张？'`;
  const rows = await sql`select (select count(*) from poll) polls, (select count(*) from poll_vote) votes, (select count(*) from site_setting) settings`;
  console.log(JSON.stringify(rows));
  await sql.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
