import { Inject, Injectable } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { asc, eq, sql } from 'drizzle-orm';
import {
  LEADERBOARD_RANGES,
  type LeaderboardItem,
  type LeaderboardRange,
  type LeaderboardResponse,
} from '@shared/api.interface';
import { appUser, penName } from '@server/database/schema';
import { SettingsService } from '@server/modules/settings/settings.service';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
function getWeekStart(): Date {
  const now = new Date();
  const shanghaiMs = now.getTime() + 8 * 60 * 60 * 1000;
  const shanghai = new Date(shanghaiMs);
  const year = shanghai.getUTCFullYear();
  const month = shanghai.getUTCMonth();
  const date = shanghai.getUTCDate();
  const dayOfWeek = shanghai.getUTCDay();
  const diff = (dayOfWeek + 6) % 7;
  const mondayShanghaiMs = Date.UTC(year, month, date) - diff * 24 * 60 * 60 * 1000;
  return new Date(mondayShanghaiMs - 8 * 60 * 60 * 1000);
}

interface CountRow {
  pen_name_id: string;
  cnt: number | string;
}

interface AwardRow {
  pen_name_id: string;
  pts: number | string;
}

@Injectable()
export class LeaderboardService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly settingsService: SettingsService,
  ) {}

  async getLeaderboard(rangeParam?: string): Promise<LeaderboardResponse> {
    const range: LeaderboardRange = (LEADERBOARD_RANGES as readonly string[]).includes(
      rangeParam ?? '',
    )
      ? (rangeParam as LeaderboardRange)
      : 'all';
    const weekStart = getWeekStart();
    const weekIso = weekStart.toISOString();
    const rules = await this.settingsService.getPointRules();

    const isWeek = range === 'week';
    const articleRows = await this.db.execute(isWeek
      ? sql`
          select a.pen_name_id, count(*)::int as cnt
          from article a
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
            and a.approved_at >= ${weekIso}
          group by a.pen_name_id
        `
      : sql`
          select a.pen_name_id, count(*)::int as cnt
          from article a
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
          group by a.pen_name_id
        `);

    const likeRows = await this.db.execute(isWeek
      ? sql`
          select a.pen_name_id, count(*)::int as cnt
          from article_like l
          join article a on a.id = l.article_id
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
            and l._created_at >= ${weekIso}
          group by a.pen_name_id
        `
      : sql`
          select a.pen_name_id, count(*)::int as cnt
          from article_like l
          join article a on a.id = l.article_id
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
          group by a.pen_name_id
        `);

    const commentRows = await this.db.execute(isWeek
      ? sql`
          select a.pen_name_id, count(*)::int as cnt
          from article_comment c
          join article a on a.id = c.article_id
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
            and c._created_at >= ${weekIso}
          group by a.pen_name_id
        `
      : sql`
          select a.pen_name_id, count(*)::int as cnt
          from article_comment c
          join article a on a.id = c.article_id
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
          group by a.pen_name_id
        `);

    const viewRows = await this.db.execute(isWeek
      ? sql`
          select a.pen_name_id, count(*)::int as cnt
          from article_view v
          join article a on a.id = v.article_id
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
            and v._created_at >= ${weekIso}
          group by a.pen_name_id
        `
      : sql`
          select a.pen_name_id, count(*)::int as cnt
          from article_view v
          join article a on a.id = v.article_id
          join subjournal s on s.id = a.subjournal_id
          join app_user u on u.id = a.author_id
          where a.status = 'approved' and u.status = 'approved'
            and s.status = 'approved' and s.is_active = true
            and a.pen_name_id is not null
          group by a.pen_name_id
        `);

    const awardRows = await this.db.execute(isWeek
      ? sql`
          select pen_name_id, coalesce(sum(points), 0)::int as pts
          from activity_award
          where _created_at >= ${weekIso}
          group by pen_name_id
        `
      : sql`
          select pen_name_id, coalesce(sum(points), 0)::int as pts
          from activity_award
          group by pen_name_id
        `);

    const metrics = new Map<
      string,
      {
        articleCount: number;
        likeCount: number;
        commentCount: number;
        viewCount: number;
        awardPoints: number;
      }
    >();
    const ensure = (id: string) => {
      const existing = metrics.get(id);
      if (existing) return existing;
      const fresh = {
        articleCount: 0,
        likeCount: 0,
        commentCount: 0,
        viewCount: 0,
        awardPoints: 0,
      };
      metrics.set(id, fresh);
      return fresh;
    };
    for (const row of articleRows as unknown as CountRow[]) {
      if (row.pen_name_id) ensure(row.pen_name_id).articleCount = Number(row.cnt ?? 0);
    }
    for (const row of likeRows as unknown as CountRow[]) {
      if (row.pen_name_id) ensure(row.pen_name_id).likeCount = Number(row.cnt ?? 0);
    }
    for (const row of commentRows as unknown as CountRow[]) {
      if (row.pen_name_id) ensure(row.pen_name_id).commentCount = Number(row.cnt ?? 0);
    }
    for (const row of viewRows as unknown as CountRow[]) {
      if (row.pen_name_id) ensure(row.pen_name_id).viewCount = Number(row.cnt ?? 0);
    }
    for (const row of awardRows as unknown as AwardRow[]) {
      if (row.pen_name_id) ensure(row.pen_name_id).awardPoints = Number(row.pts ?? 0);
    }

    const penRows = await this.db
      .select({
        id: penName.id,
        name: penName.name,
        userId: penName.userId,
        ownerNickname: appUser.nickname,
        ownerStatus: appUser.status,
      })
      .from(penName)
      .innerJoin(appUser, eq(penName.userId, appUser.id))
      .orderBy(asc(penName.name))
      .limit(500);
    const penMap = new Map(penRows.map((row) => [row.id, row]));

    const items: LeaderboardItem[] = [];
    for (const [penNameId, metric] of metrics.entries()) {
      const meta = penMap.get(penNameId);
      if (!meta || meta.ownerStatus !== 'approved') continue;
      const points = Math.round(
        metric.articleCount * rules.article +
          metric.likeCount * rules.like +
          metric.commentCount * rules.comment +
          metric.viewCount * rules.view +
          metric.awardPoints,
      );
      const hasActivity =
        metric.articleCount +
          metric.likeCount +
          metric.commentCount +
          metric.viewCount +
          metric.awardPoints >
        0;
      if (!hasActivity && points <= 0) continue;
      items.push({
        rank: 0,
        penNameId,
        penName: meta.name,
        userId: meta.userId,
        ownerNickname: meta.ownerNickname,
        articleCount: metric.articleCount,
        likeCount: metric.likeCount,
        commentCount: metric.commentCount,
        viewCount: metric.viewCount,
        points,
      });
    }
    items.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (b.articleCount !== a.articleCount) return b.articleCount - a.articleCount;
      if (b.likeCount !== a.likeCount) return b.likeCount - a.likeCount;
      return a.penName.localeCompare(b.penName, 'zh-Hans-CN');
    });
    const ranked = items.slice(0, 100).map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    return {
      range,
      weekStart: weekStart.toISOString(),
      items: ranked,
      rules,
    };
  }
}
