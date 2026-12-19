# 项目记忆

## 数据库连接注入

- 现象：从 `@lark-apaas/fullstack-nestjs-core` 导入 `DRIZZLE_DATABASE` 类型不存在、oxlint 报依赖不符。
- 根因：当前模板的数据库 token 与类型由 `@lark-apaas/nestjs-datapaas` 导出（`PG_DATABASE`、`PostgresJsDatabase`），`PlatformModule.forRoot()` 已注册连接。
- 修复：`import { PG_DATABASE, type PostgresJsDatabase } from '@lark-apaas/nestjs-datapaas'`，并在 dependencies 中声明该包。

## 本地接口自测入口

- 现象：直连 NestJS 3000 返回 404，裸 curl 写接口返回 403 `csrf token not found`。
- 根因：路由带 `CLIENT_BASE_PATH` 前缀（`/app/<app_id>/api/...`），且本地入口要求 CSRF 双头。
- 修复：curl 打 `http://127.0.0.1:8001$CLIENT_BASE_PATH/api/...`，同时带 `Cookie: suda-csrf-token=<X>` 与 `X-Suda-Csrf-Token: <X>`；业务登录态用 `X-App-Auth-Token: Bearer <JWT>`。

## RLS 缺少 anon 写策略导致更新/删除静默无效

- 现象：后端接口返回 200 且返回体看似成功，但数据库行未变化（如审核用户状态仍为 pending）；Drizzle update/delete 不抛错。
- 根因：应用运行时数据库身份是 anon/authenticated（业务登录是自建 JWT，不是平台身份）；表只对 authenticated 开放 UPDATE/DELETE 策略时，anon 的写操作被 RLS 过滤为 0 行且不报错。
- 修复：业务表补齐 `CREATE POLICY ... FOR UPDATE/DELETE TO anon USING (true) WITH CHECK (true)`，改完后用接口写 + 数据库回读验证。
