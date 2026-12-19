import { defineConfig } from 'drizzle-kit';

/**
 * 只在本地离线生成建表 SQL 用：
 *   npx drizzle-kit generate
 * 产物在 drizzle/ 目录，部署时用 psql 或 pg_dump 导入即可。
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './server/database/schema.ts',
  out: './drizzle',
  verbose: true,
  strict: false,
});
