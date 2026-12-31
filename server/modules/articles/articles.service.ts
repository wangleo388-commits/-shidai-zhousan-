import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import {
  isContentStatus,
  type ArticleDetail,
  type ArticleListQuery,
  type ArticleListResponse,
  type ArticleSummary,
  type ContentStatus,
  type DeleteArticleResponse,
  type ViewResponse,
} from '@shared/api.interface';
import {
  appUser,
  article,
  articleLike,
  articleView,
  penName,
  subjournal,
} from '@server/database/schema';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { AuditService } from '@server/modules/audit/audit.service';
import { SubjournalsService } from '@server/modules/subjournals/subjournals.service';

// 元旦十天自动过审窗口（北京时间）：2026-12-31 00:00 起，至 2027-01-10 00:00 前（即 12/31～1/9 共 10 天）
export const NEW_YEAR_AUTO_APPROVE_START = '2026-12-31T00:00:00+08:00';
export const NEW_YEAR_AUTO_APPROVE_END = '2027-01-10T00:00:00+08:00';

export function isNewYearAutoApproveWindow(now: Date = new Date()): boolean {
  const t = now.getTime();
  return (
    t >= Date.parse(NEW_YEAR_AUTO_APPROVE_START) &&
    t < Date.parse(NEW_YEAR_AUTO_APPROVE_END)
  );
}
import { JournalService } from '@server/modules/journal/journal.service';
import type {
  ArticleListQueryDto,
  CreateArticleDto,
  UpdateArticleDto,
} from './articles.dto';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFAULT_PAGE_SIZE = 10;

const contentLengthSql = sql<number>`char_length(${article.content})::int`;
const likeCountSql = sql<number>`(select count(*)::int from article_like l where l.article_id = ${article.id})`;
const commentCountSql = sql<number>`(select count(*)::int from article_comment c where c.article_id = ${article.id})`;

function toReadingMinutes(contentLength: number): number {
  return Math.max(1, Math.ceil(contentLength / 400));
}

function buildExcerpt(content: string): string {
  const plain = content
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`~>]/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 90 ? `${plain.slice(0, 90)}…` : plain;
}

export function normalizeCoverUrl(raw: string | undefined): string {
  const value = (raw ?? '').trim();
  if (!value) return '';
  if (!/^https?:\/\//i.test(value)) {
    throw new BadRequestException('封面需为 http(s) 图片地址');
  }
  if (value.length > 500) {
    throw new BadRequestException('封面地址最多 500 个字符');
  }
  return value;
}

interface ArticleRow {
  id: string;
  title: string;
  excerpt: string;
  category: string;
  coverUrl: string;
  subjournalId: string;
  subjournalName: string;
  subjournalColor: string;
  penNameId: string | null;
  penName: string;
  authorId: string;
  authorNickname: string;
  status: string;
  rejectReason: string;
  reviewedByName: string;
  reviewedAt: Date | null;
  publishedAt: Date;
  approvedAt: Date | null;
  viewCount: number;
  contentLength: number;
  likeCount: number;
  commentCount: number;
}

export const articleSummarySelect = {
  id: article.id,
  title: article.title,
  excerpt: article.excerpt,
  category: article.category,
  coverUrl: article.coverUrl,
  subjournalId: article.subjournalId,
  subjournalName: subjournal.name,
  subjournalColor: subjournal.themeColor,
  penNameId: article.penNameId,
  penName: article.penName,
  authorId: article.authorId,
  authorNickname: appUser.nickname,
  status: article.status,
  rejectReason: article.rejectReason,
  reviewedByName: article.reviewedByName,
  reviewedAt: article.reviewedAt,
  publishedAt: article.publishedAt,
  approvedAt: article.approvedAt,
  viewCount: article.viewCount,
  contentLength: contentLengthSql,
  likeCount: likeCountSql,
  commentCount: commentCountSql,
};

export function mapArticleSummary(row: ArticleRow): ArticleSummary {
  return {
    id: row.id,
    title: row.title,
    excerpt: row.excerpt,
    category: row.category,
    coverUrl: row.coverUrl,
    subjournalId: row.subjournalId,
    subjournalName: row.subjournalName,
    subjournalColor: row.subjournalColor,
    penNameId: row.penNameId,
    penName: row.penName,
    authorId: row.authorId,
    authorNickname: row.authorNickname,
    status: isContentStatus(row.status) ? row.status : 'pending',
    rejectReason: row.rejectReason,
    reviewedByName: row.reviewedByName,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    publishedAt: row.publishedAt.toISOString(),
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    readingMinutes: toReadingMinutes(row.contentLength),
    likeCount: row.likeCount,
    commentCount: row.commentCount,
    viewCount: row.viewCount,
  };
}

@Injectable()
export class ArticlesService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly subjournalsService: SubjournalsService,
    private readonly auditService: AuditService,
    private readonly journalService: JournalService,
  ) {}

  private async withReprints<T extends ArticleSummary>(
    items: T[],
  ): Promise<T[]> {
    const stamps = await this.journalService.getStampsByArticleIds(
      items.map((item) => item.id),
    );
    return items.map((item) => ({
      ...item,
      reprints: stamps.get(item.id) ?? [],
    }));
  }

  private publicConditions(): SQL[] {
    return [
      eq(article.status, 'approved'),
      eq(appUser.status, 'approved'),
      eq(subjournal.status, 'approved'),
      eq(subjournal.isActive, true),
    ];
  }

  private normalizePaging(query: ArticleListQuery): {
    page: number;
    pageSize: number;
  } {
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1;
    const pageSize =
      query.pageSize && query.pageSize > 0
        ? Math.min(Math.floor(query.pageSize), 50)
        : DEFAULT_PAGE_SIZE;
    return { page, pageSize };
  }

  async listPublic(query: ArticleListQueryDto): Promise<ArticleListResponse> {
    const { page, pageSize } = this.normalizePaging(query);
    const conditions = this.publicConditions();
    if (query.subjournalId) {
      conditions.push(eq(article.subjournalId, query.subjournalId));
    }
    if (query.penNameId) {
      conditions.push(eq(article.penNameId, query.penNameId));
    }
    const where = and(...conditions);
    const [rows, totalRows] = await Promise.all([
      this.db
        .select(articleSummarySelect)
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(where)
        .orderBy(desc(article.publishedAt), desc(article.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db
        .select({ total: count() })
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(where),
    ]);
    const items = await this.withReprints(
      rows.map((row: ArticleRow) => mapArticleSummary(row)),
    );
    return {
      items,
      total: totalRows[0]?.total ?? 0,
      page,
      pageSize,
    };
  }

  async listMine(
    userId: string,
    query: ArticleListQueryDto,
  ): Promise<ArticleListResponse> {
    const { page, pageSize } = this.normalizePaging(query);
    const where = eq(article.authorId, userId);
    const [rows, totalRows] = await Promise.all([
      this.db
        .select(articleSummarySelect)
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(where)
        .orderBy(desc(article.publishedAt), desc(article.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db
        .select({ total: count() })
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(where),
    ]);
    const mineItems = await this.withReprints(
      rows.map((row: ArticleRow) => mapArticleSummary(row)),
    );
    return {
      items: mineItems,
      total: totalRows[0]?.total ?? 0,
      page,
      pageSize,
    };
  }

  async getDetail(
    id: string,
    viewer?: AppUserContext,
  ): Promise<ArticleDetail> {
    if (!UUID_RE.test(id)) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    const rows = await this.db
      .select({
        ...articleSummarySelect,
        content: article.content,
        authorStatus: appUser.status,
        subjournalStatus: subjournal.status,
        subjournalActive: subjournal.isActive,
      })
      .from(article)
      .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
      .innerJoin(appUser, eq(article.authorId, appUser.id))
      .where(eq(article.id, id))
      .limit(1);
    const found = rows[0];
    if (!found) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    const isPublic =
      found.status === 'approved' &&
      found.authorStatus === 'approved' &&
      found.subjournalStatus === 'approved' &&
      found.subjournalActive === true;
    const canViewPrivate =
      viewer &&
      (viewer.id === found.authorId ||
        viewer.role === 'admin' ||
        viewer.adminPermissions.includes('article_review'));
    if (!isPublic && !canViewPrivate) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    let likedByMe = false;
    if (viewer) {
      const likeRows = await this.db
        .select({ id: articleLike.id })
        .from(articleLike)
        .where(
          and(
            eq(articleLike.articleId, id),
            eq(articleLike.userId, viewer.id),
          ),
        )
        .limit(1);
      likedByMe = likeRows.length > 0;
    }
    const detail: ArticleDetail = {
      ...mapArticleSummary(found),
      content: found.content,
      likedByMe,
    };
    const [withReprint] = await this.withReprints([detail]);
    return withReprint;
  }

  private async getOwnedArticle(
    userId: string,
    id: string,
  ): Promise<{ id: string; authorId: string }> {
    if (!UUID_RE.test(id)) {
      throw new NotFoundException('文章不存在或已删除');
    }
    const rows = await this.db
      .select({ id: article.id, authorId: article.authorId })
      .from(article)
      .where(eq(article.id, id))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('文章不存在或已删除');
    if (found.authorId !== userId) {
      throw new ForbiddenException('只能修改自己发布的文章');
    }
    return found;
  }

  private async getOwnedPenName(
    userId: string,
    penNameId: string,
  ): Promise<{ id: string; name: string }> {
    if (!UUID_RE.test(penNameId)) {
      throw new BadRequestException('请选择署名笔名');
    }
    const rows = await this.db
      .select({ id: penName.id, name: penName.name, userId: penName.userId })
      .from(penName)
      .where(eq(penName.id, penNameId))
      .limit(1);
    const found = rows[0];
    if (!found || found.userId !== userId) {
      throw new BadRequestException('所选笔名不存在或不属于当前账号');
    }
    return { id: found.id, name: found.name };
  }

  async create(
    user: AppUserContext,
    dto: CreateArticleDto,
  ): Promise<ArticleDetail> {
    if (user.accountType !== 'creator') {
      throw new ForbiddenException('浏览账户不能投稿，请使用创作账户');
    }
    const title = dto.title.trim();
    const category = dto.category.trim();
    const content = dto.content.trim();
    if (!title) throw new BadRequestException('标题不能为空');
    if (!category) throw new BadRequestException('栏目不能为空');
    if (!content) throw new BadRequestException('正文不能为空');
    const coverUrl = normalizeCoverUrl(dto.coverUrl);
    const chosenPenName = await this.getOwnedPenName(user.id, dto.penNameId);
    await this.subjournalsService.assertCanPublish(dto.subjournalId);

    const now = new Date();
    const autoApprove = isNewYearAutoApproveWindow(now);
    const rows = await this.db
      .insert(article)
      .values({
        title,
        content,
        excerpt: buildExcerpt(content),
        columnKey: '',
        subjournalId: dto.subjournalId,
        authorId: user.id,
        authorName: chosenPenName.name,
        isSample: false,
        isTakenDown: false,
        reviewedByName: autoApprove ? '系统自动通过（元旦活动）' : '',
        reviewedAt: autoApprove ? now : null,
        publishedAt: now,
        penNameId: chosenPenName.id,
        penName: chosenPenName.name,
        category,
        coverUrl,
        status: autoApprove ? 'approved' : 'pending',
        rejectReason: '',
        approvedAt: autoApprove ? now : null,
        viewCount: 0,
      })
      .returning({ id: article.id });
    const created = rows[0];
    if (!created) throw new BadRequestException('投稿失败，请稍后重试');
    return this.getDetail(created.id, user);
  }

  async update(
    user: AppUserContext,
    id: string,
    dto: UpdateArticleDto,
  ): Promise<ArticleDetail> {
    await this.getOwnedArticle(user.id, id);
    const now = new Date();
    const autoApprove = isNewYearAutoApproveWindow(now);
    const patch: Partial<typeof article.$inferInsert> = {
      updatedAt: now,
      status: autoApprove ? 'approved' : 'pending',
      rejectReason: '',
      approvedAt: autoApprove ? now : null,
      reviewedAt: autoApprove ? now : null,
      reviewedByName: autoApprove ? '系统自动通过（元旦活动）' : '',
    };
    let changed = false;

    if (dto.penNameId !== undefined) {
      const chosen = await this.getOwnedPenName(user.id, dto.penNameId);
      patch.penNameId = chosen.id;
      patch.penName = chosen.name;
      patch.authorName = chosen.name;
      changed = true;
    }
    if (dto.subjournalId !== undefined) {
      await this.subjournalsService.assertCanPublish(dto.subjournalId);
      patch.subjournalId = dto.subjournalId;
      changed = true;
    }
    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) throw new BadRequestException('标题不能为空');
      patch.title = title;
      changed = true;
    }
    if (dto.category !== undefined) {
      const category = dto.category.trim();
      if (!category) throw new BadRequestException('栏目不能为空');
      patch.category = category;
      changed = true;
    }
    if (dto.content !== undefined) {
      const content = dto.content.trim();
      if (!content) throw new BadRequestException('正文不能为空');
      patch.content = content;
      patch.excerpt = buildExcerpt(content);
      changed = true;
    }
    if (dto.coverUrl !== undefined) {
      patch.coverUrl = normalizeCoverUrl(dto.coverUrl);
      changed = true;
    }
    if (!changed) {
      throw new BadRequestException('没有需要更新的内容');
    }

    const rows = await this.db
      .update(article)
      .set(patch)
      .where(and(eq(article.id, id), eq(article.authorId, user.id)))
      .returning({ id: article.id });
    if (!rows[0]) throw new NotFoundException('文章不存在或已删除');
    return this.getDetail(id, user);
  }

  async remove(
    user: AppUserContext,
    id: string,
  ): Promise<DeleteArticleResponse> {
    await this.getOwnedArticle(user.id, id);
    const rows = await this.db
      .delete(article)
      .where(and(eq(article.id, id), eq(article.authorId, user.id)))
      .returning({ id: article.id });
    const deleted = rows[0];
    if (!deleted) throw new NotFoundException('文章不存在或已删除');
    return { id: deleted.id };
  }

  async recordView(id: string, viewerKey: string): Promise<ViewResponse> {
    if (!UUID_RE.test(id)) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    const visibleRows = await this.db
      .select({ id: article.id, viewCount: article.viewCount })
      .from(article)
      .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
      .innerJoin(appUser, eq(article.authorId, appUser.id))
      .where(and(eq(article.id, id), ...this.publicConditions()))
      .limit(1);
    const visible = visibleRows[0];
    if (!visible) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    const inserted = await this.db
      .insert(articleView)
      .values({ articleId: id, viewerKey: viewerKey.slice(0, 80) })
      .onConflictDoNothing({
        target: [articleView.articleId, articleView.viewerKey],
      })
      .returning({ id: articleView.id });
    if (inserted.length === 0) {
      return { viewCount: visible.viewCount };
    }
    const updated = await this.db
      .update(article)
      .set({ viewCount: sql`${article.viewCount} + 1` })
      .where(eq(article.id, id))
      .returning({ viewCount: article.viewCount });
    return { viewCount: updated[0]?.viewCount ?? visible.viewCount };
  }

  async listAdmin(query: {
    status?: string;
    search?: string;
    page?: number;
    pageSize?: number;
  }): Promise<ArticleListResponse> {
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1;
    const pageSize =
      query.pageSize && query.pageSize > 0
        ? Math.min(Math.floor(query.pageSize), 50)
        : 20;
    const conditions: SQL[] = [];
    const status: ContentStatus | undefined =
      query.status && isContentStatus(query.status)
        ? query.status
        : undefined;
    if (status) conditions.push(eq(article.status, status));
    const search = query.search?.trim();
    if (search) {
      const pattern = `%${search.replace(/%/g, '')}%`;
      conditions.push(
        sql`(${article.title} ilike ${pattern} or ${article.penName} ilike ${pattern})`,
      );
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [rows, totalRows] = await Promise.all([
      this.db
        .select(articleSummarySelect)
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(where)
        .orderBy(desc(article.publishedAt), desc(article.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db
        .select({ total: count() })
        .from(article)
        .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
        .innerJoin(appUser, eq(article.authorId, appUser.id))
        .where(where),
    ]);
    return {
      items: rows.map((row: ArticleRow) => mapArticleSummary(row)),
      total: totalRows[0]?.total ?? 0,
      page,
      pageSize,
    };
  }

  async reviewArticle(
    id: string,
    approve: boolean,
    rawReason: string | undefined,
    actor: AppUserContext,
  ): Promise<ArticleSummary> {
    if (!UUID_RE.test(id)) throw new NotFoundException('文章不存在');
    const reason = rawReason?.trim() ?? '';
    if (!approve && !reason) {
      throw new BadRequestException('驳回文章需要填写理由');
    }
    const now = new Date();
    const rows = await this.db
      .update(article)
      .set({
        status: approve ? 'approved' : 'rejected',
        rejectReason: approve ? '' : reason,
        approvedAt: approve ? now : null,
        reviewedBy: actor.id,
        reviewedByName: actor.nickname,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(article.id, id))
      .returning({ id: article.id });
    if (!rows[0]) throw new NotFoundException('文章不存在');
    const result = await this.db
      .select(articleSummarySelect)
      .from(article)
      .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
      .innerJoin(appUser, eq(article.authorId, appUser.id))
      .where(eq(article.id, id))
      .limit(1);
    const row = result[0];
    if (!row) throw new NotFoundException('文章不存在');
    await this.auditService.record({
      actor,
      module: 'article',
      action: approve ? 'approve' : 'reject',
      targetType: 'article',
      targetId: id,
      targetTitle: row.title,
      reason: approve ? '' : reason,
    });
    return mapArticleSummary(row);
  }

  async listPenNamesForAdmin(): Promise<
    Array<{
      id: string;
      userId: string;
      ownerNickname: string;
      name: string;
      articleCount: number;
    }>
  > {
    const rows = await this.db
      .select({
        id: penName.id,
        userId: penName.userId,
        ownerNickname: appUser.nickname,
        name: penName.name,
        articleCount: sql<number>`(select count(*)::int from article a where a.pen_name_id = pen_name.id)`,
      })
      .from(penName)
      .innerJoin(appUser, eq(penName.userId, appUser.id))
      .where(eq(appUser.status, 'approved'))
      .orderBy(penName.name)
      .limit(500);
    return rows;
  }
}
