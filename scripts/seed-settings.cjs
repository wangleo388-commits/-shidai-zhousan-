const postgres = require('postgres');

const url =
  process.env.DB_URL ||
  'postgresql://postgres:smsnvmxb@dbconn.sealoshzh.site:44563/postgres';

const aboutContent = `注意：严禁发布政治敏感，攻击同学，传播虚假消息等包含敏感信息的文章

时代周三是一份由高三三班同学共同书写的刊物，不一定周三更新。我们相信，写作不必喧哗，把日常里的「观察」与故事写下来，就已经足够。

在这里你可以做什么

· 注册账号后申请成为创作账户，拥有属于自己的笔名；
· 申请创建子刊，邀请同学一起编辑；
· 投稿文章，经管理员审核后与大家见面；
· 点赞、评论，参与每周的创作榜与活动。

当前阶段

本站为初版：所有功能都在真实运行，内容由同学们自行发布。`;

const siteIntro =
  '时代周三 · 高三三班学生刊物。写作不必喧哗，把日常里的观察与故事写下来，就已经足够。';

(async () => {
  const sql = postgres(url, { max: 1, connect_timeout: 15, onnotice: () => {} });
  try {
    const rows = [
      { key: 'site_name', value: '时代周三' },
      { key: 'site_intro', value: siteIntro },
      { key: 'about_content', value: aboutContent },
    ];
    for (const r of rows) {
      await sql`
        insert into site_setting (key, value, _updated_at)
        values (${r.key}, ${r.value}, now())
        on conflict (key) do update
          set value = excluded.value, _updated_at = now()`;
    }
    const saved = await sql`
      select key, length(value) as len from site_setting order by key`;
    console.log(saved.map((r) => `${r.key}(${r.len})`).join(', '));
  } catch (e) {
    console.log('FAILED:', e.message);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
})();
