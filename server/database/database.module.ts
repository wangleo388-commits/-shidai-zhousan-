import { Global, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';

import { createDatabase, PG_DATABASE, type DatabaseHandle } from './drizzle';

const logger = new Logger('DatabaseModule');

let handle: DatabaseHandle | null = null;

@Global()
@Module({
  providers: [
    {
      provide: PG_DATABASE,
      useFactory: (): DatabaseHandle['db'] => {
        const connectionString = process.env.DATABASE_URL;
        if (!connectionString) {
          throw new Error(
            '缺少 DATABASE_URL 环境变量，请参考 .env.example 配置 PostgreSQL 连接串',
          );
        }
        handle = createDatabase(connectionString, {
          ssl: process.env.DATABASE_SSL === 'true',
          max: Number(process.env.DATABASE_POOL_MAX || '10'),
        });
        logger.log('已连接 PostgreSQL');
        return handle.db;
      },
    },
  ],
  exports: [PG_DATABASE],
})
export class DatabaseModule implements OnApplicationShutdown {
  async onApplicationShutdown(): Promise<void> {
    if (handle) {
      await handle.client.end({ timeout: 5 });
      handle = null;
    }
  }
}
