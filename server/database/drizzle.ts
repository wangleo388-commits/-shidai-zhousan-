import postgres, { type Sql } from 'postgres';

import { drizzle, type PostgresJsDatabase as DrizzlePgDatabase } from 'drizzle-orm/postgres-js';

import * as schema from './schema';

/** 注入令牌：各业务 service 通过 @Inject(PG_DATABASE) 拿到 drizzle 实例 */
export const PG_DATABASE = 'PG_DATABASE';

/** 业务代码里使用的数据库类型（带 schema，支持 db.query.*） */
export type PostgresJsDatabase = DrizzlePgDatabase<typeof schema>;

export interface DatabaseHandle {
  db: PostgresJsDatabase;
  client: Sql;
}

/**
 * 用标准的 PostgreSQL 连接串创建 drizzle 实例。
 * 不再依赖平台注入的 PG_DATABASE，DATABASE_URL 配好即可运行。
 */
export function createDatabase(
  connectionString: string,
  options: { max?: number; ssl?: boolean } = {},
): DatabaseHandle {
  const client = postgres(connectionString, {
    max: options.max ?? 10,
    ssl: options.ssl ? 'require' : undefined,
    onnotice: () => undefined,
  });

  const db = drizzle(client, { schema }) as PostgresJsDatabase;

  return { db, client };
}
