import {
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, count, desc, eq, ilike, or, sql, type SQL } from 'drizzle-orm';
import type {
  AdminCommentItem,
  AdminCommentListResponse,
  ArticleListResponse,
  ArticleSummary,
  SubjournalSummary,
} from '@shared/api.interface';
import { appUser, article, articleComment, subjournal } from '@server/database/schema';
import { AuditService } from '@server/modules/audit/audit.service';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { ArticlesService } from '@server/modules/articles/articles.service';
import { SubjournalsService } from '@server/modules/subjournals/subjournals.service';
import type {
  AdminCommentQueryDto,
  AdminArticleQueryDto,
} from './admin.dto';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AdminContentService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly articlesService: ArticlesService,
    private readonly subjournalsService: SubjournalsService,
    private readonly auditService: AuditService,
  ) {}

  listArticles(query: AdminArticleQueryDto): Promise<ArticleListResponse> {
    return this.articlesService.listAdmin({
      status: query.status,
      search: query.search,
      page: query.page,
      pageSize: query.pageSize,
    });
  }

  reviewArticle(
    id: string,
    approve: boolean,
    rejectReason: string | undefined,
    actor: AppUserContext,
  ): Promise<ArticleSummary> {
    return this.articlesService.reviewArticle(
      id,
      approve,
      rejectReason,
      actor,
    );
  }

  listSubjournals(status?: string): Promise<SubjournalSummary[]> {
    return this.subjournalsService.listAdmin(status);
  }

  async listComments(
    query: AdminCommentQueryDto,
  ): Promise<AdminCommentListResponse> {
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1;
    const pageSize =
      query.pageSize && query.pageSize > 0
        ? Math.min(Math.floor(query.pageSize), 50)
        : 20;
    const conditions: SQL[] = [];
    const search = query.search?.trim();
    if (search) {
      const pattern = `%${search.replace(/%/g, '')}%`;
      conditions.push(
        or(
          ilike(articleComment.content, pattern),
          ilike(articleComment.authorName, pattern),
        ) as SQL,
      );
    }
    if (query.articleId) {
      if (!UUID_PATTERN.test(query.articleId)) {
        throw new NotFoundException('文章不存在');
      }
      conditions.push(eq(articleComment.articleId, query.articleId));
    }
    if (query.userId) {
      if (!UUID_PATTERN.test(query.userId)) {
        throw new NotFoundException('用户不存在');
      }
      conditions.push(eq(articleComment.userId, query.userId));
    }
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          id: articleComment.id,
          articleId: articleComment.articleId,
          articleTitle: article.title,
          userId: articleComment.userId,
          authorName: articleComment.authorName,
          content: articleComment.content,
          createdAt: articleComment.createdAt,
        })
        .from(articleComment)
        .innerJoin(article, eq(articleComment.articleId, article.id))
        .where(where)
        .orderBy(desc(articleComment.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db
        .select({ total: count() })
        .from(articleComment)
        .where(where),
    ]);
    const items: AdminCommentItem[] = rows.map((row) => ({
      id: row.id,
      articleId: row.articleId,
      articleTitle: row.articleTitle,
      userId: row.userId,
      authorName: row.authorName,
      content: row.content,
      createdAt: row.createdAt.toISOString(),
    }));
    return { items, total: totalRows[0]?.total ?? 0 };
  }

  async deleteComment(
    id: string,
    actor: AppUserContext,
  ): Promise<{ id: string }> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('评论不存在');
    const existing = await this.db
      .select({
        id: articleComment.id,
        content: articleComment.content,
        authorName: articleComment.authorName,
        articleTitle: article.title,
      })
      .from(articleComment)
      .innerJoin(article, eq(articleComment.articleId, article.id))
      .where(eq(articleComment.id, id))
      .limit(1);
    const comment = existing[0];
    if (!comment) throw new NotFoundException('评论不存在');
    const rows = await this.db
      .delete(articleComment)
      .where(eq(articleComment.id, id))
      .returning({ id: articleComment.id });
    if (!rows[0]) throw new NotFoundException('评论不存在');
    await this.auditService.record({
      actor,
      module: 'comment',
      action: 'delete',
      targetType: 'comment',
      targetId: id,
      targetTitle: `${comment.articleTitle} · ${comment.authorName}：${comment.content.slice(0, 60)}`,
      reason: '',
    });
    return { id: rows[0].id };
  }

  async getArticleCountByAuthor(): Promise<Map<string, number>> {
    const rows = await this.db
      .select({
        authorId: article.authorId,
        total: sql<number>`count(*)::int`,
      })
      .from(article)
      .groupBy(article.authorId);
    return new Map(rows.map((row) => [row.authorId, row.total]));
  }
}
