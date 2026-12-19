import { Controller, Get } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';

import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';

@Controller('api/health')
export class HealthController {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  @Get()
  async check(): Promise<{ ok: boolean; database: boolean; time: string }> {
    let database = false;
    try {
      await this.db.execute(sql`select 1`);
      database = true;
    } catch {
      database = false;
    }
    return {
      ok: database,
      database,
      time: new Date().toISOString(),
    };
  }
}
