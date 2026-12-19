import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, asc, count, eq, ne, sql } from 'drizzle-orm';
import {
  MAX_PEN_NAMES,
  type PenNameItem,
  type PublicPenNameItem,
} from '@shared/api.interface';
import { appUser, article, penName, subjournalEditor } from '@server/database/schema';
import {
  extractPostgresErrorCode,
  type AppUserContext,
} from '@server/modules/auth/auth.types';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class PenNamesService {
  private readonly logger = new Logger(PenNamesService.name);

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  private async countArticles(penNameId: string): Promise<number> {
    const rows = await this.db
      .select({ total: count() })
      .from(article)
      .where(eq(article.penNameId, penNameId));
    return rows[0]?.total ?? 0;
  }

  async listMine(userId: string): Promise<PenNameItem[]> {
    const rows = await this.db
      .select({
        id: penName.id,
        userId: penName.userId,
        name: penName.name,
        createdAt: penName.createdAt,
        articleCount: sql<number>`(select count(*)::int from article a where a.pen_name_id = pen_name.id)`,
      })
      .from(penName)
      .where(eq(penName.userId, userId))
      .orderBy(asc(penName.createdAt));
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      name: row.name,
      articleCount: row.articleCount,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async listPublic(): Promise<PublicPenNameItem[]> {
    const rows = await this.db
      .select({
        id: penName.id,
        name: penName.name,
        userId: penName.userId,
        ownerNickname: appUser.nickname,
      })
      .from(penName)
      .innerJoin(appUser, eq(penName.userId, appUser.id))
      .where(eq(appUser.status, 'approved'))
      .orderBy(asc(penName.name));
    return rows;
  }

  private async assertNameAvailable(
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const conditions = [eq(penName.name, name)];
    if (excludeId) {
      conditions.push(ne(penName.id, excludeId));
    }
    const rows = await this.db
      .select({ id: penName.id })
      .from(penName)
      .where(and(...conditions))
      .limit(1);
    if (rows.length > 0) {
      throw new ConflictException('该笔名已被使用，请换一个笔名');
    }
  }

  async create(user: AppUserContext, rawName: string): Promise<PenNameItem> {
    if (user.accountType !== 'creator') {
      throw new ForbiddenException('只有创作账户可以创建笔名');
    }
    const name = rawName.trim();
    if (!name) throw new BadRequestException('笔名不能为空');

    const existingRows = await this.db
      .select({ total: count() })
      .from(penName)
      .where(eq(penName.userId, user.id));
    if ((existingRows[0]?.total ?? 0) >= MAX_PEN_NAMES) {
      throw new BadRequestException(
        `每个创作账户最多 ${MAX_PEN_NAMES} 个笔名`,
      );
    }
    await this.assertNameAvailable(name);

    try {
      const rows = await this.db
        .insert(penName)
        .values({ userId: user.id, name })
        .returning({
          id: penName.id,
          userId: penName.userId,
          name: penName.name,
          createdAt: penName.createdAt,
        });
      const created = rows[0];
      if (!created) {
        throw new BadRequestException('创建笔名失败，请稍后重试');
      }
      return {
        id: created.id,
        userId: created.userId,
        name: created.name,
        articleCount: 0,
        createdAt: created.createdAt.toISOString(),
      };
    } catch (error: unknown) {
      if (error instanceof BadRequestException) throw error;
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('该笔名已被使用，请换一个笔名');
      }
      this.logger.error(
        '创建笔名失败',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  async rename(
    user: AppUserContext,
    id: string,
    rawName: string,
  ): Promise<PenNameItem> {
    if (!UUID_RE.test(id)) throw new NotFoundException('笔名不存在');
    const name = rawName.trim();
    if (!name) throw new BadRequestException('笔名不能为空');

    const rows = await this.db
      .select({ id: penName.id, userId: penName.userId })
      .from(penName)
      .where(eq(penName.id, id))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('笔名不存在');
    if (found.userId !== user.id) {
      throw new ForbiddenException('只能修改自己的笔名');
    }
    await this.assertNameAvailable(name, id);

    try {
      await this.db.transaction(async (tx) => {
        await tx
          .update(penName)
          .set({ name, updatedAt: new Date() })
          .where(eq(penName.id, id));
        await tx
          .update(article)
          .set({ penName: name, updatedAt: new Date() })
          .where(eq(article.penNameId, id));
        await tx
          .update(subjournalEditor)
          .set({ displayName: name })
          .where(eq(subjournalEditor.penNameId, id));
      });
    } catch (error: unknown) {
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('该笔名已被使用，请换一个笔名');
      }
      throw error;
    }

    const updated = await this.db
      .select({
        id: penName.id,
        userId: penName.userId,
        name: penName.name,
        createdAt: penName.createdAt,
      })
      .from(penName)
      .where(eq(penName.id, id))
      .limit(1);
    const row = updated[0];
    if (!row) throw new NotFoundException('笔名不存在');
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      articleCount: await this.countArticles(id),
      createdAt: row.createdAt.toISOString(),
    };
  }

  async remove(
    user: AppUserContext,
    id: string,
    migrateToPenNameId?: string,
  ): Promise<{ id: string }> {
    if (!UUID_RE.test(id)) throw new NotFoundException('笔名不存在');
    const rows = await this.db
      .select({ id: penName.id, userId: penName.userId })
      .from(penName)
      .where(eq(penName.id, id))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('笔名不存在');
    if (found.userId !== user.id) {
      throw new ForbiddenException('只能删除自己的笔名');
    }

    const articleCount = await this.countArticles(id);
    if (articleCount > 0) {
      if (!migrateToPenNameId) {
        throw new ConflictException(
          `该笔名下有 ${articleCount} 篇文章，请先选择迁移的笔名再删除`,
        );
      }
      if (!UUID_RE.test(migrateToPenNameId) || migrateToPenNameId === id) {
        throw new BadRequestException('请选择另一个自己的笔名用于迁移文章');
      }
      const targetRows = await this.db
        .select({ id: penName.id, userId: penName.userId, name: penName.name })
        .from(penName)
        .where(eq(penName.id, migrateToPenNameId))
        .limit(1);
      const target = targetRows[0];
      if (!target || target.userId !== user.id) {
        throw new BadRequestException('迁移目标必须是自己的另一个笔名');
      }
      await this.db.transaction(async (tx) => {
        await tx
          .update(article)
          .set({
            penNameId: target.id,
            penName: target.name,
            updatedAt: new Date(),
          })
          .where(eq(article.penNameId, id));
        await tx
          .update(subjournalEditor)
          .set({ penNameId: null, displayName: user.nickname })
          .where(eq(subjournalEditor.penNameId, id));
        await tx.delete(penName).where(eq(penName.id, id));
      });
    } else {
      await this.db.transaction(async (tx) => {
        await tx
          .update(subjournalEditor)
          .set({ penNameId: null, displayName: user.nickname })
          .where(eq(subjournalEditor.penNameId, id));
        await tx.delete(penName).where(eq(penName.id, id));
      });
    }
    return { id };
  }
}
