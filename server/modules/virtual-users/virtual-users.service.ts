import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { randomBytes, randomInt, randomUUID, scryptSync } from 'node:crypto';
import { and, asc, count, eq, sql } from 'drizzle-orm';

import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import {
  appUser,
  article,
  articleLike,
  articleView,
  siteSetting,
  subjournal,
  virtualArticlePlan,
} from '@server/database/schema';
import type {
  BoostAllArticlesResponse,
  GenerateVirtualUsersResponse,
  RunVirtualSimulationResponse,
  UpdateVirtualUserSettingsRequest,
  VirtualUserItem,
  VirtualUserOverviewResponse,
  VirtualUserSettings,
} from '@shared/api.interface';

const SETTING_KEY = 'virtual_engagement';
const LAST_RUN_KEY = 'virtual_engagement_last_run';
const TICK_MS = 10 * 60 * 1000;
const DEFAULT_COUNT = 35;

const DEFAULT_SETTINGS: VirtualUserSettings = {
  enabled: true,
  dailyRevisit: true,
  minViews: 15,
  maxViews: 20,
  minLikes: 3,
  maxLikes: 5,
};

const NICKNAME_POOL = [
  '晚风抄书人',
  '青柠汽水',
  '半卷诗',
  '南巷旧灯',
  '拾光者',
  '雾岛听书',
  '橘子海',
  '冬眠的鲸',
  '纸上月光',
  '木木夕',
  '山海邮差',
  '南枝',
  '一杯冷萃',
  '云间信使',
  '不眠书店',
  '余温',
  '风起时',
  '少年游',
  '白露未晞',
  '林间小径',
  '深夜书店',
  '落笔成诗',
  '小满',
  '春信',
  '写字的人',
  '旧唱片',
  '雾中灯',
  '偏爱黄昏',
  '四月的风',
  '书页之间',
  '慢慢读书',
  '薄荷糖',
  '明月照我',
  '子夜听雨',
  '晴窗',
  '渡口',
  '折柳',
  '听雨眠',
  '墨白',
  '静水流深',
];

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function pickInt(min: number, max: number): number {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  return low + randomInt(high - low + 1);
}

function shuffle<T>(input: T[]): T[] {
  const list = [...input];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const a = list[i] as T;
    const b = list[j] as T;
    list[i] = b;
    list[j] = a;
  }
  return list;
}

function hoursFromNow(hours: number): Date {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

function minutesFromNow(minutes: number): Date {
  return new Date(Date.now() + minutes * 60 * 1000);
}

@Injectable()
export class VirtualUsersService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(VirtualUsersService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  onModuleInit(): void {
    if (process.env.VIRTUAL_ENGAGEMENT === 'false') return;
    setTimeout(() => {
      void this.run().catch((error: unknown) => {
        this.logger.warn(`虚拟用户模拟首轮执行失败：${String(error)}`);
      });
    }, 60 * 1000).unref?.();
    this.timer = setInterval(() => {
      void this.run().catch((error: unknown) => {
        this.logger.warn(`虚拟用户模拟执行失败：${String(error)}`);
      });
    }, TICK_MS);
    this.timer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private async readSettings(): Promise<VirtualUserSettings> {
    const rows = await this.db
      .select({ value: siteSetting.value })
      .from(siteSetting)
      .where(eq(siteSetting.key, SETTING_KEY))
      .limit(1);
    const raw = rows[0]?.value;
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw) as Partial<VirtualUserSettings>;
      return {
        enabled:
          typeof parsed.enabled === 'boolean'
            ? parsed.enabled
            : DEFAULT_SETTINGS.enabled,
        dailyRevisit:
          typeof parsed.dailyRevisit === 'boolean'
            ? parsed.dailyRevisit
            : DEFAULT_SETTINGS.dailyRevisit,
        minViews: DEFAULT_SETTINGS.minViews,
        maxViews: DEFAULT_SETTINGS.maxViews,
        minLikes: DEFAULT_SETTINGS.minLikes,
        maxLikes: DEFAULT_SETTINGS.maxLikes,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private async writeSetting(key: string, value: string): Promise<void> {
    await this.db
      .insert(siteSetting)
      .values({ key, value })
      .onConflictDoUpdate({
        target: siteSetting.key,
        set: { value, updatedAt: new Date() },
      });
  }

  async getOverview(): Promise<VirtualUserOverviewResponse> {
    const settings = await this.readSettings();
    const [userRows, viewRows, likeRows] = await Promise.all([
      this.db
        .select({
          id: appUser.id,
          nickname: appUser.nickname,
          username: appUser.username,
          createdAt: appUser.createdAt,
        })
        .from(appUser)
        .where(eq(appUser.isVirtual, true))
        .orderBy(asc(appUser.createdAt)),
      this.db
        .select({
          userId: sql<string>`split_part(${articleView.viewerKey}, ':', 2)`,
          total: sql<number>`count(*)::int`,
          lastAt: sql<Date | null>`max(${articleView.createdAt})`,
        })
        .from(articleView)
        .where(sql`${articleView.viewerKey} like 'vu:%'`)
        .groupBy(sql`split_part(${articleView.viewerKey}, ':', 2)`),
      this.db
        .select({
          userId: articleLike.userId,
          total: sql<number>`count(*)::int`,
          lastAt: sql<Date | null>`max(${articleLike.createdAt})`,
        })
        .from(articleLike)
        .innerJoin(appUser, eq(articleLike.userId, appUser.id))
        .where(eq(appUser.isVirtual, true))
        .groupBy(articleLike.userId),
    ]);

    const viewMap = new Map(
      viewRows.map((row) => [row.userId, { total: Number(row.total ?? 0), lastAt: row.lastAt }]),
    );
    const likeMap = new Map(
      likeRows.map((row) => [row.userId, { total: Number(row.total ?? 0), lastAt: row.lastAt }]),
    );

    const items: VirtualUserItem[] = userRows.map((row) => {
      const views = viewMap.get(row.id);
      const likes = likeMap.get(row.id);
      const stamps = [views?.lastAt, likes?.lastAt]
        .filter((value): value is Date => Boolean(value))
        .map((value) => new Date(value).getTime());
      const lastActive = stamps.length > 0 ? new Date(Math.max(...stamps)) : null;
      return {
        id: row.id,
        nickname: row.nickname,
        username: row.username,
        views: views?.total ?? 0,
        likes: likes?.total ?? 0,
        createdAt: row.createdAt.toISOString(),
        lastActiveAt: lastActive ? lastActive.toISOString() : null,
      };
    });

    const [planRows, publicRows, lastRunRows] = await Promise.all([
      this.db.select({ total: count() }).from(virtualArticlePlan),
      this.db
        .select({ total: count() })
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(
          and(
            eq(article.status, 'approved'),
            eq(article.isTakenDown, false),
            eq(subjournal.status, 'approved'),
            eq(subjournal.isActive, true),
            eq(appUser.status, 'approved'),
            eq(appUser.isVirtual, false),
          ),
        ),
      this.db
        .select({ value: siteSetting.value })
        .from(siteSetting)
        .where(eq(siteSetting.key, LAST_RUN_KEY))
        .limit(1),
    ]);

    const planned = Number(planRows[0]?.total ?? 0);
    const publicTotal = Number(publicRows[0]?.total ?? 0);
    const lastRun = lastRunRows[0]?.value ?? null;

    return {
      settings,
      total: items.length,
      virtualViews: items.reduce((sum, item) => sum + item.views, 0),
      virtualLikes: items.reduce((sum, item) => sum + item.likes, 0),
      plannedArticles: planned,
      waitingArticles: Math.max(publicTotal - planned, 0),
      lastRunAt: lastRun,
      items,
    };
  }

  async generate(target = DEFAULT_COUNT): Promise<GenerateVirtualUsersResponse> {
    const countRows = await this.db
      .select({ total: count() })
      .from(appUser)
      .where(eq(appUser.isVirtual, true));
    const existing = Number(countRows[0]?.total ?? 0);
    const need = Math.max(target - existing, 0);
    if (need === 0) {
      return { created: 0, total: existing };
    }

    const usedRows = await this.db
      .select({ username: appUser.username, nickname: appUser.nickname })
      .from(appUser)
      .where(eq(appUser.isVirtual, true));
    const usedNames = new Set(usedRows.map((row) => row.nickname));
    const candidates = shuffle(NICKNAME_POOL.filter((name) => !usedNames.has(name)));

    const values: Array<typeof appUser.$inferInsert> = [];
    for (let i = 0; i < need; i += 1) {
      const base = candidates[i % Math.max(candidates.length, 1)] ?? '读者';
      const suffix = candidates.length < need ? `·${randomInt(10, 99)}` : '';
      const nickname = `${base}${suffix}`.slice(0, 50);
      const username = `vu_${randomBytes(4).toString('hex')}`;
      values.push({
        username,
        passwordHash: hashPassword(randomBytes(12).toString('hex')),
        nickname,
        role: 'user',
        email: '',
        accountType: 'browse',
        status: 'approved',
        rejectReason: '',
        theme: 'default',
        reviewedByName: '系统',
        contactInfo: '',
        showEmail: false,
        showContact: false,
        isVirtual: true,
      });
    }

    await this.db.insert(appUser).values(values).onConflictDoNothing({
      target: appUser.username,
    });

    const afterRows = await this.db
      .select({ total: count() })
      .from(appUser)
      .where(eq(appUser.isVirtual, true));
    const total = Number(afterRows[0]?.total ?? 0);
    return { created: Math.max(total - existing, 0), total };
  }

  async updateSettings(
    patch: UpdateVirtualUserSettingsRequest,
  ): Promise<VirtualUserSettings> {
    const current = await this.readSettings();
    const next: VirtualUserSettings = {
      ...current,
      ...(typeof patch.enabled === 'boolean' ? { enabled: patch.enabled } : {}),
      ...(typeof patch.dailyRevisit === 'boolean'
        ? { dailyRevisit: patch.dailyRevisit }
        : {}),
    };
    await this.writeSetting(SETTING_KEY, JSON.stringify(next));
    return next;
  }

  /** 清空所有模拟痕迹：虚拟浏览、虚拟点赞与计划（保留虚拟账号） */
  async clearData(): Promise<{ ok: true }> {
    await this.db.execute(sql`
      delete from article_view
      where viewer_key like 'vu:%'
    `);
    await this.db.execute(sql`
      delete from article_like l
      using app_user u
      where l.user_id = u.id and u.is_virtual = true
    `);
    await this.db.delete(virtualArticlePlan);
    await this.db.execute(sql`
      update article a
      set view_count = (select count(*)::int from article_view v where v.article_id = a.id)
    `);
    await this.writeSetting(LAST_RUN_KEY, '');
    return { ok: true };
  }

  private async removeVirtualUsers(): Promise<void> {
    await this.db.delete(appUser).where(eq(appUser.isVirtual, true));
  }

  async resetUsers(): Promise<{ ok: true }> {
    await this.clearData();
    await this.removeVirtualUsers();
    return { ok: true };
  }

  private async listVirtualUserIds(): Promise<string[]> {
    const rows = await this.db
      .select({ id: appUser.id })
      .from(appUser)
      .where(eq(appUser.isVirtual, true));
    return rows.map((row) => row.id);
  }

  private publicArticleConditions() {
    return and(
      eq(article.status, 'approved'),
      eq(article.isTakenDown, false),
      eq(subjournal.status, 'approved'),
      eq(subjournal.isActive, true),
      eq(appUser.status, 'approved'),
      eq(appUser.isVirtual, false),
    );
  }

  async run(force = false): Promise<RunVirtualSimulationResponse> {
    const ranAt = new Date();
    const empty: RunVirtualSimulationResponse = {
      seededArticles: 0,
      addedViews: 0,
      addedLikes: 0,
      ranAt: ranAt.toISOString(),
    };
    if (this.running) return empty;

    const settings = await this.readSettings();
    if (!settings.enabled && !force) return empty;

    const userIds = await this.listVirtualUserIds();
    if (userIds.length === 0) return empty;

    this.running = true;
    let seededArticles = 0;
    let addedViews = 0;
    let addedLikes = 0;

    try {
      // 1) 发布满 1 小时、还没有模拟计划的文章：建立计划并补足基线浏览
      const oneHourAgo = new Date(ranAt.getTime() - 60 * 60 * 1000);
      const pending = await this.db
        .select({ id: article.id })
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(
          and(
            this.publicArticleConditions(),
            sql`${article.publishedAt} <= ${oneHourAgo.toISOString()}`,
            sql`not exists (select 1 from virtual_article_plan p where p.article_id = ${article.id})`,
          ),
        )
        .orderBy(asc(article.publishedAt))
        .limit(8);

      for (const row of pending) {
        const statRows = await this.db
          .select({
            viewCount: article.viewCount,
            likeCount: sql<number>`(
              select count(*)::int from article_like l where l.article_id = ${row.id}
            )`,
          })
          .from(article)
          .where(eq(article.id, row.id))
          .limit(1);
        const currentViews = Number(statRows[0]?.viewCount ?? 0);
        const currentLikes = Number(statRows[0]?.likeCount ?? 0);

        // 目标总量 15–20 次浏览：只补差额，不叠加在真实浏览之上
        const desiredViews = pickInt(settings.minViews, settings.maxViews);
        const addViews = Math.max(desiredViews - currentViews, 0);
        // 目标总量 3–5 个赞：真实点赞已够就不补
        const desiredLikes = pickInt(settings.minLikes, settings.maxLikes);
        const virtualLikeTarget = Math.max(desiredLikes - currentLikes, 0);

        const viewers = shuffle(userIds).slice(0, addViews);
        if (viewers.length > 0) {
          await this.db
            .insert(articleView)
            .values(
              viewers.map((userId) => ({
                articleId: row.id,
                viewerKey: `vu:${userId}:${randomUUID().slice(0, 8)}`,
              })),
            )
            .onConflictDoNothing({
              target: [articleView.articleId, articleView.viewerKey],
            });
          addedViews += viewers.length;
        }
        await this.db.execute(sql`
          update article a
          set view_count = greatest(
            a.view_count,
            (select count(*)::int from article_view v where v.article_id = a.id)
          )
          where a.id = ${row.id}
        `);
        await this.db
          .insert(virtualArticlePlan)
          .values({
            articleId: row.id,
            targetViews: addViews,
            targetLikes: virtualLikeTarget,
            viewsDone: viewers.length,
            likesDone: 0,
            nextLikeAt:
              virtualLikeTarget > 0
                ? minutesFromNow(pickInt(15, 90))
                : hoursFromNow(24 * 365),
            nextRevisitAt: hoursFromNow(pickInt(20, 30)),
          })
          .onConflictDoNothing({ target: virtualArticlePlan.articleId });
        seededArticles += 1;
      }

      // 2) 点赞：按计划分几天陆续点上
      const dueLikes = await this.db
        .select({
          articleId: virtualArticlePlan.articleId,
          targetLikes: virtualArticlePlan.targetLikes,
          likesDone: virtualArticlePlan.likesDone,
        })
        .from(virtualArticlePlan)
        .innerJoin(article, eq(virtualArticlePlan.articleId, article.id))
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(
          and(
            this.publicArticleConditions(),
            sql`${virtualArticlePlan.likesDone} < ${virtualArticlePlan.targetLikes}`,
            sql`${virtualArticlePlan.nextLikeAt} <= ${ranAt.toISOString()}`,
          ),
        )
        .orderBy(asc(virtualArticlePlan.nextLikeAt))
        .limit(12);

      for (const plan of dueLikes) {
        const existingRows = await this.db
          .select({ userId: articleLike.userId })
          .from(articleLike)
          .where(eq(articleLike.articleId, plan.articleId));
        const liked = new Set(existingRows.map((row) => row.userId));
        const candidate = shuffle(userIds).find((id) => !liked.has(id));
        if (!candidate) continue;
        const inserted = await this.db
          .insert(articleLike)
          .values({ articleId: plan.articleId, userId: candidate })
          .onConflictDoNothing({
            target: [articleLike.articleId, articleLike.userId],
          })
          .returning({ id: articleLike.id });
        if (inserted.length === 0) continue;
        addedLikes += 1;
        await this.db
          .update(virtualArticlePlan)
          .set({
            likesDone: sql`${virtualArticlePlan.likesDone} + 1`,
            nextLikeAt: hoursFromNow(pickInt(5, 18)),
            updatedAt: new Date(),
          })
          .where(eq(virtualArticlePlan.articleId, plan.articleId));
      }

      // 3) 回访：每天让少量虚拟读者再来看一眼
      if (settings.dailyRevisit) {
        const dueRevisits = await this.db
          .select({ articleId: virtualArticlePlan.articleId })
          .from(virtualArticlePlan)
          .innerJoin(article, eq(virtualArticlePlan.articleId, article.id))
          .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
          .innerJoin(appUser, eq(article.authorId, appUser.id))
          .where(
            and(
              this.publicArticleConditions(),
              sql`${virtualArticlePlan.nextRevisitAt} <= ${ranAt.toISOString()}`,
            ),
          )
          .orderBy(asc(virtualArticlePlan.nextRevisitAt))
          .limit(10);

        for (const plan of dueRevisits) {
          const visitCount = pickInt(1, 3);
          const visitors = shuffle(userIds).slice(0, visitCount);
          if (visitors.length > 0) {
            await this.db
              .insert(articleView)
              .values(
                visitors.map((userId) => ({
                  articleId: plan.articleId,
                  viewerKey: `vu:${userId}:${randomUUID().slice(0, 8)}`,
                })),
              )
              .onConflictDoNothing({
                target: [articleView.articleId, articleView.viewerKey],
              });
            await this.db.execute(sql`
              update article
              set view_count = view_count + ${visitors.length}
              where id = ${plan.articleId}
            `);
            addedViews += visitors.length;
          }
          await this.db
            .update(virtualArticlePlan)
            .set({ nextRevisitAt: hoursFromNow(pickInt(20, 30)), updatedAt: new Date() })
            .where(eq(virtualArticlePlan.articleId, plan.articleId));
        }
      }

      await this.writeSetting(LAST_RUN_KEY, ranAt.toISOString());
      return {
        seededArticles,
        addedViews,
        addedLikes,
        ranAt: ranAt.toISOString(),
      };
    } finally {
      this.running = false;
    }
  }

  /** 一次性增量：给全部公开文章各 +5 赞 +10 浏览（仅超管手动触发） */
  async boostAll(): Promise<BoostAllArticlesResponse> {
    const ranAt = new Date();
    const empty: BoostAllArticlesResponse = {
      boostedArticles: 0,
      addedViews: 0,
      addedLikes: 0,
      ranAt: ranAt.toISOString(),
    };
    if (this.running) return empty;

    const userIds = await this.listVirtualUserIds();
    if (userIds.length === 0) return empty;

    const VIEWS_PER_ARTICLE = 10;
    const LIKES_PER_ARTICLE = 5;

    this.running = true;
    let boostedArticles = 0;
    let addedViews = 0;
    let addedLikes = 0;

    try {
      const rows = await this.db
        .select({ id: article.id })
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(this.publicArticleConditions())
        .orderBy(asc(article.publishedAt));

      for (const row of rows) {
        const viewers = shuffle(userIds).slice(0, VIEWS_PER_ARTICLE);
        if (viewers.length > 0) {
          await this.db
            .insert(articleView)
            .values(
              viewers.map((userId) => ({
                articleId: row.id,
                viewerKey: `vu:${userId}:${randomUUID().slice(0, 8)}`,
              })),
            )
            .onConflictDoNothing({
              target: [articleView.articleId, articleView.viewerKey],
            });
          addedViews += viewers.length;
          await this.db.execute(sql`
            update article
            set view_count = view_count + ${viewers.length}
            where id = ${row.id}
          `);
        }

        const existingRows = await this.db
          .select({ userId: articleLike.userId })
          .from(articleLike)
          .where(eq(articleLike.articleId, row.id));
        const liked = new Set(existingRows.map((item) => item.userId));
        const candidates = shuffle(userIds)
          .filter((id) => !liked.has(id))
          .slice(0, LIKES_PER_ARTICLE);
        if (candidates.length > 0) {
          const inserted = await this.db
            .insert(articleLike)
            .values(
              candidates.map((userId) => ({
                articleId: row.id,
                userId,
              })),
            )
            .onConflictDoNothing({
              target: [articleLike.articleId, articleLike.userId],
            })
            .returning({ id: articleLike.id });
          addedLikes += inserted.length;
        }

        boostedArticles += 1;
      }

      return {
        boostedArticles,
        addedViews,
        addedLikes,
        ranAt: ranAt.toISOString(),
      };
    } finally {
      this.running = false;
    }
  }
}
