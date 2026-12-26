import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { desc } from 'drizzle-orm';
import {
  isActivityStatus,
  type ActivityApplyRole,
  type ActivityItem,
  type ActivitySignupItem,
  type ActivityStatus,
  type MyActivitySignup,
} from '@shared/api.interface';
import { activity } from '@server/database/schema';

interface SignupRow {
  id: string;
  apply_role: string;
  note: string;
  created_at: Date;
}

const APPLY_ROLES: ActivityApplyRole[] = ['participant', 'creator', 'admin'];

function normalizeRole(value: string | null | undefined): ActivityApplyRole {
  return APPLY_ROLES.includes(value as ActivityApplyRole)
    ? (value as ActivityApplyRole)
    : 'participant';
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

@Injectable()
export class ActivitiesService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  async listPublic(userId?: string): Promise<ActivityItem[]> {
    const rows = await this.db
      .select()
      .from(activity)
      .orderBy(desc(activity.startAt), desc(activity.createdAt))
      .limit(50);

    const countRows = (await this.db.execute(sql`
      select activity_id, count(*)::int as cnt
      from activity_signup
      group by activity_id
    `)) as unknown as Array<{ activity_id: string; cnt: number }>;
    const countMap = new Map(countRows.map((r) => [r.activity_id, r.cnt]));

    let myRows: Array<{
      activity_id: string;
      id: string;
      apply_role: string;
      note: string;
      created_at: Date;
    }> = [];
    if (userId) {
      myRows = (await this.db.execute(sql`
        select activity_id, id, apply_role, note, _created_at as created_at
        from activity_signup
        where user_id = ${userId}
      `)) as unknown as typeof myRows;
    }
    const myMap = new Map<string, MyActivitySignup>();
    for (const r of myRows) {
      myMap.set(r.activity_id, {
        id: r.id,
        applyRole: normalizeRole(r.apply_role),
        note: r.note,
        createdAt: toIso(r.created_at),
      });
    }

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
      signupCount: countMap.get(row.id) ?? 0,
      mySignup: myMap.get(row.id) ?? null,
    }));
  }

  private async getActivityOrThrow(activityId: string) {
    const rows = await this.db
      .select()
      .from(activity)
      .where(sql`id = ${activityId}::uuid`)
      .limit(1);
    const target = rows[0];
    if (!target) throw new NotFoundException('活动不存在');
    return target;
  }

  async signup(
    userId: string,
    activityId: string,
    body: { applyRole?: ActivityApplyRole; note?: string },
  ): Promise<MyActivitySignup> {
    const target = await this.getActivityOrThrow(activityId);
    if (target.status !== 'ongoing') {
      throw new BadRequestException('活动已结束，无法继续报名');
    }
    const applyRole = normalizeRole(body.applyRole ?? 'participant');
    const note = (body.note ?? '').trim().slice(0, 500);

    const rows = (await this.db.execute(sql`
      insert into activity_signup (activity_id, user_id, apply_role, note)
      values (${activityId}::uuid, ${userId}::uuid, ${applyRole}, ${note})
      on conflict (activity_id, user_id) do update
      set apply_role = excluded.apply_role,
          note = excluded.note,
          _updated_at = current_timestamp
      returning id, apply_role, note, _created_at as created_at
    `)) as unknown as SignupRow[];

    const row = rows[0];
    if (!row) throw new BadRequestException('报名失败，请稍后重试');
    return {
      id: row.id,
      applyRole: normalizeRole(row.apply_role),
      note: row.note,
      createdAt: toIso(row.created_at),
    };
  }

  async cancelSignup(userId: string, activityId: string): Promise<{ ok: true }> {
    await this.getActivityOrThrow(activityId);
    await this.db.execute(sql`
      delete from activity_signup
      where activity_id = ${activityId}::uuid and user_id = ${userId}::uuid
    `);
    return { ok: true };
  }

  async listSignups(activityId: string): Promise<ActivitySignupItem[]> {
    await this.getActivityOrThrow(activityId);
    const rows = (await this.db.execute(sql`
      select
        s.id,
        s.activity_id,
        s.user_id,
        s.apply_role,
        s.note,
        s._created_at as created_at,
        u.username,
        u.nickname,
        u.role as user_role,
        u.status as user_status
      from activity_signup s
      join app_user u on u.id = s.user_id
      where s.activity_id = ${activityId}::uuid
      order by s._created_at desc
    `)) as unknown as Array<{
      id: string;
      activity_id: string;
      user_id: string;
      apply_role: string;
      note: string;
      created_at: Date;
      username: string;
      nickname: string;
      user_role: string;
      user_status: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      activityId: r.activity_id,
      userId: r.user_id,
      username: r.username,
      nickname: r.nickname,
      userRole: r.user_role,
      userStatus: r.user_status,
      applyRole: normalizeRole(r.apply_role),
      note: r.note,
      createdAt: toIso(r.created_at),
    }));
  }

  async removeSignup(signupId: string): Promise<{ ok: true }> {
    await this.db.execute(sql`
      delete from activity_signup where id = ${signupId}::uuid
    `);
    return { ok: true };
  }
}
