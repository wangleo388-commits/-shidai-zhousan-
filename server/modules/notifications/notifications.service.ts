import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { and, count, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import {
  appUser,
  notification,
} from '@server/database/schema';
import type {
  AdminNotificationRecipient,
  AdminRecentPushListResponse,
  AdminSendNotificationRequest,
  AdminSendNotificationResponse,
  NotificationListResponse,
  NotificationType,
  UnreadNotificationCountResponse,
  UserNotificationItem,
} from '@shared/api.interface';
import type { NotificationListQueryDto } from './notifications.dto';

const snippet = (text: string, max = 80): string => {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
};

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  private async isRealUser(userId: string): Promise<boolean> {
    const rows = await this.db
      .select({ isVirtual: appUser.isVirtual, status: appUser.status })
      .from(appUser)
      .where(eq(appUser.id, userId))
      .limit(1);
    const row = rows[0];
    return Boolean(row && !row.isVirtual && row.status !== 'banned');
  }

  /** 文章被点赞：匿名通知作者，绝不写入或返回点赞人身份；取消再赞不会刷重复未读 */
  async notifyArticleLiked(input: {
    authorId: string;
    likerId: string;
    articleId: string;
    articleTitle: string;
  }): Promise<void> {
    try {
      const { authorId, likerId, articleId, articleTitle } = input;
      if (authorId === likerId) return;
      if (!(await this.isRealUser(authorId))) return;
      const existing = await this.db
        .select({ id: notification.id })
        .from(notification)
        .where(
          and(
            eq(notification.userId, authorId),
            eq(notification.type, 'like'),
            eq(notification.articleId, articleId),
            eq(notification.isRead, false),
          ),
        )
        .limit(1);
      if (existing.length > 0) return;
      await this.db.insert(notification).values({
        userId: authorId,
        type: 'like',
        title: '你的文章收到了新点赞',
        content: `有读者赞了你的文章《${articleTitle}》，感谢你的创作。`,
        articleId,
      });
    } catch (error) {
      this.logger.warn(`写入点赞通知失败：${String(error)}`);
    }
  }

  /** 文章收到评论 / 评论收到回复时通知作者，附评论摘要 */
  async notifyNewComment(input: {
    articleId: string;
    articleTitle: string;
    articleAuthorId: string;
    commenterId: string;
    commenterName: string;
    content: string;
    parentCommentAuthorId?: string | null;
  }): Promise<void> {
    try {
      const excerpt = snippet(input.content, 80);
      const tasks: Array<Promise<unknown>> = [];
      if (input.articleAuthorId !== input.commenterId) {
        tasks.push(this.insertForRecipient(input.articleAuthorId, {
          type: 'comment',
          title: '你的文章收到新评论',
          content: `${input.commenterName} 评论了《${input.articleTitle}》：“${excerpt}”`,
          articleId: input.articleId,
        }));
      }
      const parentAuthor = input.parentCommentAuthorId;
      if (
        parentAuthor &&
        parentAuthor !== input.commenterId &&
        parentAuthor !== input.articleAuthorId
      ) {
        tasks.push(this.insertForRecipient(parentAuthor, {
          type: 'comment',
          title: '你的评论收到了回复',
          content: `${input.commenterName} 在《${input.articleTitle}》下回复了你：“${excerpt}”`,
          articleId: input.articleId,
        }));
      }
      await Promise.all(tasks);
    } catch (error) {
      this.logger.warn(`写入评论通知失败：${String(error)}`);
    }
  }

  private async insertForRecipient(
    recipientId: string,
    data: { type: NotificationType; title: string; content: string; articleId?: string },
  ): Promise<void> {
    if (!(await this.isRealUser(recipientId))) return;
    await this.db.insert(notification).values({
      userId: recipientId,
      type: data.type,
      title: data.title.slice(0, 200),
      content: data.content,
      articleId: data.articleId ?? null,
    });
  }

  async list(userId: string, query: NotificationListQueryDto): Promise<NotificationListResponse> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const filters: SQL[] = [eq(notification.userId, userId)];
    if (query.type === 'official') {
      filters.push(inArray(notification.type, ['official', 'direct']));
    } else if (query.type) {
      filters.push(eq(notification.type, query.type));
    }
    if (query.unread === 'true') filters.push(eq(notification.isRead, false));
    const where = and(...filters);

    const [items, totals, unreadRows] = await Promise.all([
      this.db
        .select()
        .from(notification)
        .where(where)
        .orderBy(desc(notification.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db.select({ total: count() }).from(notification).where(where),
      this.db
        .select({ total: count() })
        .from(notification)
        .where(and(eq(notification.userId, userId), eq(notification.isRead, false))),
    ]);

    const mapped: UserNotificationItem[] = items.map((row) => ({
      id: row.id,
      type: row.type as NotificationType,
      title: row.title,
      content: row.content,
      articleId: row.articleId,
      isRead: row.isRead,
      createdAt: row.createdAt.toISOString(),
    }));
    return {
      items: mapped,
      total: totals[0]?.total ?? 0,
      page,
      pageSize,
      unreadCount: unreadRows[0]?.total ?? 0,
    };
  }

  async unreadCount(userId: string): Promise<UnreadNotificationCountResponse> {
    const rows = await this.db
      .select({ total: count() })
      .from(notification)
      .where(and(eq(notification.userId, userId), eq(notification.isRead, false)));
    return { count: rows[0]?.total ?? 0 };
  }

  async markRead(userId: string, ids: string[]): Promise<{ updated: number }> {
    if (ids.length === 0) return { updated: 0 };
    const updated = await this.db
      .update(notification)
      .set({ isRead: true })
      .where(and(eq(notification.userId, userId), inArray(notification.id, ids)))
      .returning({ id: notification.id });
    return { updated: updated.length };
  }

  async markAllRead(userId: string): Promise<{ updated: number }> {
    const updated = await this.db
      .update(notification)
      .set({ isRead: true })
      .where(and(eq(notification.userId, userId), eq(notification.isRead, false)))
      .returning({ id: notification.id });
    return { updated: updated.length };
  }

  async adminRecipients(search?: string): Promise<{ items: AdminNotificationRecipient[] }> {
    const kw = search?.trim();
    const filters: SQL[] = [eq(appUser.isVirtual, false), eq(appUser.status, 'approved')];
    if (kw) {
      const pattern = `%${kw}%`;
      filters.push(
        sql`(${appUser.username} ilike ${pattern} or ${appUser.nickname} ilike ${pattern})`,
      );
    }
    const rows = await this.db
      .select({
        id: appUser.id,
        username: appUser.username,
        nickname: appUser.nickname,
        accountType: appUser.accountType,
      })
      .from(appUser)
      .where(and(...filters))
      .orderBy(desc(appUser.createdAt))
      .limit(30);
    return { items: rows };
  }

  async adminRecentPushes(): Promise<AdminRecentPushListResponse> {
    const rows = (await this.db.execute(sql`
      select type, title, content,
             count(*)::int as recipient_count,
             max(_created_at) as sent_at
      from notification
      where type in ('official', 'direct')
      group by type, title, content
      order by max(_created_at) desc
      limit 15
    `)) as unknown as Array<{
      type: string;
      title: string;
      content: string;
      recipient_count: number;
      sent_at: string | Date;
    }>;
    return {
      items: rows.map((r) => ({
        type: r.type as NotificationType,
        title: r.title,
        content: r.content,
        recipientCount: Number(r.recipient_count ?? 0),
        sentAt: new Date(r.sent_at).toISOString(),
      })),
    };
  }

  async adminSend(dto: AdminSendNotificationRequest): Promise<AdminSendNotificationResponse> {
    const title = dto.title.trim();
    const content = dto.content.trim();
    if (!title || !content) {
      throw new BadRequestException('消息标题与内容不能为空');
    }

    if (dto.broadcast) {
      const recipients = await this.db
        .select({ id: appUser.id })
        .from(appUser)
        .where(and(eq(appUser.isVirtual, false), eq(appUser.status, 'approved')));
      for (let i = 0; i < recipients.length; i += 500) {
        const chunk = recipients.slice(i, i + 500);
        await this.db.insert(notification).values(
          chunk.map((u) => ({
            userId: u.id,
            type: 'official',
            title,
            content,
            articleId: null,
          })),
        );
      }
      return { sent: recipients.length };
    }

    const targetRows = await this.db
      .select({ id: appUser.id, isVirtual: appUser.isVirtual })
      .from(appUser)
      .where(
        dto.recipientId
          ? eq(appUser.id, dto.recipientId)
          : dto.username?.trim()
            ? eq(appUser.username, dto.username.trim())
            : sql`false`,
      )
      .limit(1);
    const target = targetRows[0];
    if (!target) {
      throw new BadRequestException('找不到指定的接收用户，请检查用户名或重新搜索');
    }
    if (target.isVirtual) {
      throw new BadRequestException('虚拟账号不接收站内消息');
    }
    await this.db.insert(notification).values({
      userId: target.id,
      type: 'direct',
      title,
      content,
      articleId: null,
    });
    return { sent: 1 };
  }
}
