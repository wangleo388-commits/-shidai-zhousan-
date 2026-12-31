import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, ilike } from 'drizzle-orm';

import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import {
  appUser,
  article,
  articleLike,
  siteAccessLog,
} from '@server/database/schema';
import type {
  ArticleLikeLogListResponse,
  ArticleLikeLogQuery,
  SiteAccessLogListResponse,
  SiteAccessLogQuery,
} from '@shared/api.interface';

@Injectable()
export class AccessLogService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  async recordVisit(input: {
    ip: string;
    userId: string | null;
    path: string;
    userAgent: string;
  }): Promise<{ ok: true }> {
    await this.db.insert(siteAccessLog).values({
      ip: input.ip.slice(0, 64),
      userId: input.userId,
      path: (input.path || '/').slice(0, 255),
      userAgent: input.userAgent.slice(0, 300),
    });
    return { ok: true };
  }

  async listVisits(
    query: SiteAccessLogQuery = {},
  ): Promise<SiteAccessLogListResponse> {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const offset = (page - 1) * pageSize;

    const conditions = [];
    if (query.ip?.trim()) {
      conditions.push(ilike(siteAccessLog.ip, `%${query.ip.trim()}%`));
    }
    if (query.userId?.trim()) {
      conditions.push(eq(siteAccessLog.userId, query.userId.trim()));
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          id: siteAccessLog.id,
          ip: siteAccessLog.ip,
          userId: siteAccessLog.userId,
          username: appUser.username,
          nickname: appUser.nickname,
          path: siteAccessLog.path,
          userAgent: siteAccessLog.userAgent,
          createdAt: siteAccessLog.createdAt,
        })
        .from(siteAccessLog)
        .leftJoin(appUser, eq(siteAccessLog.userId, appUser.id))
        .where(where)
        .orderBy(desc(siteAccessLog.createdAt))
        .limit(pageSize)
        .offset(offset),
      this.db
        .select({ total: count() })
        .from(siteAccessLog)
        .where(where),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        ip: row.ip,
        userId: row.userId,
        username: row.username,
        nickname: row.nickname,
        path: row.path,
        userAgent: row.userAgent,
        createdAt: row.createdAt.toISOString(),
      })),
      total: Number(totalRows[0]?.total ?? 0),
    };
  }

  async listLikes(
    query: ArticleLikeLogQuery = {},
  ): Promise<ArticleLikeLogListResponse> {
    const page = Math.max(1, Number(query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(query.pageSize) || 20));
    const offset = (page - 1) * pageSize;

    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          id: articleLike.id,
          userId: articleLike.userId,
          username: appUser.username,
          nickname: appUser.nickname,
          articleId: articleLike.articleId,
          articleTitle: article.title,
          createdAt: articleLike.createdAt,
        })
        .from(articleLike)
        .innerJoin(appUser, eq(articleLike.userId, appUser.id))
        .innerJoin(article, eq(articleLike.articleId, article.id))
        .orderBy(desc(articleLike.createdAt))
        .limit(pageSize)
        .offset(offset),
      this.db.select({ total: count() }).from(articleLike),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        username: row.username,
        nickname: row.nickname,
        articleId: row.articleId,
        articleTitle: row.articleTitle,
        createdAt: row.createdAt.toISOString(),
      })),
      total: Number(totalRows[0]?.total ?? 0),
    };
  }
}
