import { Inject, Injectable } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { asc, desc, eq } from 'drizzle-orm';
import {
  isActivityStatus,
  type ActivityItem,
  type ActivityStatus,
} from '@shared/api.interface';
import { activity } from '@server/database/schema';

@Injectable()
export class ActivitiesService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  async listPublic(): Promise<ActivityItem[]> {
    const rows = await this.db
      .select()
      .from(activity)
      .orderBy(desc(activity.startAt), desc(activity.createdAt))
      .limit(50);
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      status: (isActivityStatus(row.status) ? row.status : 'ongoing') as ActivityStatus,
      participationPoints: row.participationPoints,
      excellencePoints: row.excellencePoints,
      createdAt: row.createdAt.toISOString(),
      awards: [],
    }));
  }
}
