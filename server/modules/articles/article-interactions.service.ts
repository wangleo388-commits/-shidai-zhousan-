import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, asc, count, eq } from 'drizzle-orm';
import type {
  ArticleComment,
  CommentListResponse,
  DeleteCommentResponse,
  LikeResponse,
} from '@shared/api.interface';
import {
  appUser,
  article,
  articleComment,
  articleLike,
  subjournal,
} from '@server/database/schema';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { NotificationsService } from '@server/modules/notifications/notifications.service';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class ArticleInteractionsService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async assertArticlePublic(articleId: string): Promise<{ id: string; title: string; authorId: string }> {
    if (!UUID_RE.test(articleId)) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    const rows = await this.db
      .select({
        id: article.id,
        title: article.title,
        authorId: article.authorId,
      })
      .from(article)
      .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
      .innerJoin(appUser, eq(article.authorId, appUser.id))
      .where(
        and(
          eq(article.id, articleId),
          eq(article.status, 'approved'),
          eq(appUser.status, 'approved'),
          eq(subjournal.status, 'approved'),
          eq(subjournal.isActive, true),
        ),
      )
      .limit(1);
    const found = rows[0];
    if (!found) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    return found;
  }

  private async countLikes(articleId: string): Promise<number> {
    const rows = await this.db
      .select({ total: count() })
      .from(articleLike)
      .where(eq(articleLike.articleId, articleId));
    return rows[0]?.total ?? 0;
  }

  async like(user: AppUserContext, articleId: string): Promise<LikeResponse> {
    const art = await this.assertArticlePublic(articleId);
    const inserted = await this.db
      .insert(articleLike)
      .values({ articleId, userId: user.id })
      .onConflictDoNothing({
        target: [articleLike.articleId, articleLike.userId],
      })
      .returning({ id: articleLike.id });
    if (inserted[0]) {
      await this.notificationsService.notifyArticleLiked({
        authorId: art.authorId,
        likerId: user.id,
        articleId: art.id,
        articleTitle: art.title,
      });
    }
    return { liked: true, likeCount: await this.countLikes(articleId) };
  }

  async unlike(user: AppUserContext, articleId: string): Promise<LikeResponse> {
    if (!UUID_RE.test(articleId)) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    await this.db
      .delete(articleLike)
      .where(
        and(eq(articleLike.articleId, articleId), eq(articleLike.userId, user.id)),
      );
    return { liked: false, likeCount: await this.countLikes(articleId) };
  }

  async listComments(articleId: string): Promise<CommentListResponse> {
    if (!UUID_RE.test(articleId)) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    const exists = await this.db
      .select({ id: article.id })
      .from(article)
      .where(eq(article.id, articleId))
      .limit(1);
    if (!exists[0]) {
      throw new NotFoundException('文章不存在或尚未公开');
    }
    const rows = await this.db
      .select({
        id: articleComment.id,
        articleId: articleComment.articleId,
        userId: articleComment.userId,
        authorName: articleComment.authorName,
        content: articleComment.content,
        parentId: articleComment.parentId,
        createdAt: articleComment.createdAt,
      })
      .from(articleComment)
      .where(eq(articleComment.articleId, articleId))
      .orderBy(asc(articleComment.createdAt), asc(articleComment.id));
    const items: ArticleComment[] = rows.map((row) => ({
      id: row.id,
      articleId: row.articleId,
      userId: row.userId,
      authorName: row.authorName,
      content: row.content,
      parentId: row.parentId,
      createdAt: row.createdAt.toISOString(),
    }));
    return { items, total: items.length };
  }

  async addComment(
    user: AppUserContext,
    articleId: string,
    content: string,
    parentId?: string | null,
  ): Promise<ArticleComment> {
    const text = content.trim();
    if (!text) throw new BadRequestException('评论内容不能为空');
    const art = await this.assertArticlePublic(articleId);

    // 子评论：只保留两级，回复子评论时归到同一个一级评论下
    let rootId: string | null = null;
    let parentAuthorId: string | null = null;
    const rawParent = parentId?.trim();
    if (rawParent) {
      if (!UUID_RE.test(rawParent)) {
        throw new BadRequestException('回复的评论不存在');
      }
      const parentRows = await this.db
        .select({
          id: articleComment.id,
          articleId: articleComment.articleId,
          parentId: articleComment.parentId,
          userId: articleComment.userId,
        })
        .from(articleComment)
        .where(eq(articleComment.id, rawParent))
        .limit(1);
      const parent = parentRows[0];
      if (!parent || parent.articleId !== articleId) {
        throw new BadRequestException('回复的评论不存在或已被删除');
      }
      rootId = parent.parentId ?? parent.id;
      parentAuthorId = parent.userId;
    }

    const rows = await this.db
      .insert(articleComment)
      .values({
        articleId,
        userId: user.id,
        authorName: user.nickname,
        content: text,
        parentId: rootId,
      })
      .returning({
        id: articleComment.id,
        articleId: articleComment.articleId,
        userId: articleComment.userId,
        authorName: articleComment.authorName,
        content: articleComment.content,
        parentId: articleComment.parentId,
        createdAt: articleComment.createdAt,
      });
    const created = rows[0];
    if (!created) throw new BadRequestException('评论失败，请稍后重试');
    await this.notificationsService.notifyNewComment({
      articleId: art.id,
      articleTitle: art.title,
      articleAuthorId: art.authorId,
      commenterId: user.id,
      commenterName: user.nickname,
      content: text,
      parentCommentAuthorId: parentAuthorId,
    });
    return {
      id: created.id,
      articleId: created.articleId,
      userId: created.userId,
      authorName: created.authorName,
      content: created.content,
      parentId: created.parentId,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async deleteComment(
    user: AppUserContext,
    articleId: string,
    commentId: string,
  ): Promise<DeleteCommentResponse> {
    if (!UUID_RE.test(articleId) || !UUID_RE.test(commentId)) {
      throw new NotFoundException('评论不存在');
    }
    const rows = await this.db
      .select({ id: articleComment.id, userId: articleComment.userId })
      .from(articleComment)
      .where(
        and(
          eq(articleComment.id, commentId),
          eq(articleComment.articleId, articleId),
        ),
      )
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('评论不存在');
    if (found.userId !== user.id && user.role !== 'admin') {
      throw new ForbiddenException('只能删除自己的评论');
    }
    // 删除一级评论时连带删除其下的回复
    await this.db
      .delete(articleComment)
      .where(eq(articleComment.parentId, commentId));
    const deleted = await this.db
      .delete(articleComment)
      .where(eq(articleComment.id, commentId))
      .returning({ id: articleComment.id });
    if (!deleted[0]) throw new NotFoundException('评论不存在');
    return { id: deleted[0].id };
  }
}
