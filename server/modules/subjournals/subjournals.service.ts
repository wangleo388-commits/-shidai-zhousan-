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
import { and, asc, eq, inArray, ne, or, sql } from 'drizzle-orm';
import {
  isContentStatus,
  type ContentStatus,
  type SubjournalEditorItem,
  type SubjournalSummary,
} from '@shared/api.interface';
import {
  appUser,
  article,
  penName,
  subjournal,
  subjournalEditor,
} from '@server/database/schema';
import {
  extractPostgresErrorCode,
  type AppUserContext,
} from '@server/modules/auth/auth.types';
import { AuditService } from '@server/modules/audit/audit.service';
import type {
  AdminUpdateSubjournalDto,
  CreateSubjournalDto,
  ReviewDto,
} from './subjournals.dto';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SubjournalRow {
  id: string;
  name: string;
  tagline: string;
  coverUrl: string;
  themeColor: string;
  ownerId: string;
  ownerName: string;
  status: string;
  isActive: boolean;
  rejectReason: string;
  reviewedByName: string;
  reviewedAt: Date | null;
  createdAt: Date;
  articleCount: number;
}

const subjournalSelect = {
  id: subjournal.id,
  name: subjournal.name,
  tagline: subjournal.tagline,
  coverUrl: subjournal.coverUrl,
  themeColor: subjournal.themeColor,
  ownerId: subjournal.ownerId,
  ownerName: subjournal.ownerName,
  status: subjournal.status,
  isActive: subjournal.isActive,
  rejectReason: subjournal.rejectReason,
  reviewedByName: subjournal.reviewedByName,
  reviewedAt: subjournal.reviewedAt,
  createdAt: subjournal.createdAt,
  articleCount: sql<number>`(select count(*)::int from article a join app_user u on u.id = a.author_id where a.subjournal_id = subjournal.id and a.status = 'approved' and u.status = 'approved')`,
};

@Injectable()
export class SubjournalsService {
  private readonly logger = new Logger(SubjournalsService.name);

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly auditService: AuditService,
  ) {}

  private async attachEditors(
    ids: string[],
  ): Promise<Map<string, SubjournalEditorItem[]>> {
    const map = new Map<string, SubjournalEditorItem[]>();
    if (ids.length === 0) return map;
    const rows = await this.db
      .select({
        id: subjournalEditor.id,
        subjournalId: subjournalEditor.subjournalId,
        userId: subjournalEditor.userId,
        penNameId: subjournalEditor.penNameId,
        displayName: subjournalEditor.displayName,
      })
      .from(subjournalEditor)
      .where(inArray(subjournalEditor.subjournalId, ids))
      .orderBy(asc(subjournalEditor.createdAt));
    for (const row of rows) {
      const list = map.get(row.subjournalId) ?? [];
      list.push({
        id: row.id,
        userId: row.userId,
        penNameId: row.penNameId,
        displayName: row.displayName,
      });
      map.set(row.subjournalId, list);
    }
    return map;
  }

  private async mapSummaries(
    rows: SubjournalRow[],
  ): Promise<SubjournalSummary[]> {
    const editorMap = await this.attachEditors(rows.map((row) => row.id));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      tagline: row.tagline,
      coverUrl: row.coverUrl,
      themeColor: row.themeColor,
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      status: isContentStatus(row.status) ? row.status : 'pending',
      isActive: row.isActive,
      rejectReason: row.rejectReason,
      editors: editorMap.get(row.id) ?? [],
      articleCount: row.articleCount,
      reviewedByName: row.reviewedByName,
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
  }

  async listPublic(): Promise<SubjournalSummary[]> {
    const rows = await this.db
      .select(subjournalSelect)
      .from(subjournal)
      .where(and(eq(subjournal.status, 'approved'), eq(subjournal.isActive, true)))
      .orderBy(asc(subjournal.createdAt));
    return this.mapSummaries(rows);
  }

  async listMine(user: AppUserContext): Promise<SubjournalSummary[]> {
    const editorRows = await this.db
      .select({ subjournalId: subjournalEditor.subjournalId })
      .from(subjournalEditor)
      .where(eq(subjournalEditor.userId, user.id));
    const editorIds = Array.from(
      new Set(editorRows.map((row) => row.subjournalId)),
    );
    const condition =
      editorIds.length > 0
        ? or(eq(subjournal.ownerId, user.id), inArray(subjournal.id, editorIds))
        : eq(subjournal.ownerId, user.id);
    const rows = await this.db
      .select(subjournalSelect)
      .from(subjournal)
      .where(condition)
      .orderBy(asc(subjournal.createdAt));
    return this.mapSummaries(rows);
  }

  async getPublic(
    id: string,
    viewer?: AppUserContext,
  ): Promise<SubjournalSummary> {
    if (!UUID_RE.test(id)) throw new NotFoundException('子刊不存在');
    const rows = await this.db
      .select(subjournalSelect)
      .from(subjournal)
      .where(eq(subjournal.id, id))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('子刊不存在');
    const isPublic = found.status === 'approved' && found.isActive;
    const canViewPrivate =
      viewer &&
      (viewer.role === 'admin' ||
        viewer.id === found.ownerId ||
        (await this.db
          .select({ id: subjournalEditor.id })
          .from(subjournalEditor)
          .where(
            and(
              eq(subjournalEditor.subjournalId, id),
              eq(subjournalEditor.userId, viewer.id),
            ),
          )
          .limit(1)
          .then((list) => list.length > 0)));
    if (!isPublic && !canViewPrivate) {
      throw new NotFoundException('子刊不存在或未通过审核');
    }
    const summaries = await this.mapSummaries([found]);
    return summaries[0];
  }

  private async assertNameAvailable(
    name: string,
    excludeId?: string,
  ): Promise<void> {
    const conditions = [
      eq(subjournal.name, name),
      ne(subjournal.status, 'rejected'),
    ];
    if (excludeId) conditions.push(ne(subjournal.id, excludeId));
    const rows = await this.db
      .select({ id: subjournal.id })
      .from(subjournal)
      .where(and(...conditions))
      .limit(1);
    if (rows.length > 0) {
      throw new BadRequestException('已有同名子刊，请换一个名称');
    }
  }

  async create(
    user: AppUserContext,
    dto: CreateSubjournalDto,
  ): Promise<SubjournalSummary> {
    const name = dto.name.trim();
    const tagline = dto.tagline.trim();
    if (!name) throw new BadRequestException('子刊名称不能为空');
    if (!tagline) throw new BadRequestException('一句话简介不能为空');
    const editorPenNameIds = Array.from(
      new Set(dto.editorPenNameIds ?? []),
    );
    if (editorPenNameIds.length > 10) {
      throw new BadRequestException('主编最多选择 10 位');
    }
    await this.assertNameAvailable(name);

    const editorEntries: Array<{
      userId: string;
      penNameId: string | null;
      displayName: string;
    }> = [];

    if (editorPenNameIds.length > 0) {
      const penRows = await this.db
        .select({
          id: penName.id,
          name: penName.name,
          userId: penName.userId,
        })
        .from(penName)
        .innerJoin(appUser, eq(penName.userId, appUser.id))
        .where(
          and(
            inArray(penName.id, editorPenNameIds),
            eq(appUser.status, 'approved'),
          ),
        );
      if (penRows.length !== editorPenNameIds.length) {
        throw new BadRequestException('所选主编笔名不存在或不可用');
      }
      const ownSelected = penRows.some((row) => row.userId === user.id);
      if (!ownSelected) {
        editorEntries.push({
          userId: user.id,
          penNameId: null,
          displayName: user.nickname,
        });
      }
      for (const row of penRows) {
        editorEntries.push({
          userId: row.userId,
          penNameId: row.id,
          displayName: row.name,
        });
      }
    } else {
      editorEntries.push({
        userId: user.id,
        penNameId: null,
        displayName: user.nickname,
      });
    }

    const deduped = new Map<string, (typeof editorEntries)[number]>();
    for (const entry of editorEntries) {
      deduped.set(`${entry.userId}:${entry.penNameId ?? ''}`, entry);
    }

    try {
      const createdId = await this.db.transaction(async (tx) => {
        const rows = await tx
          .insert(subjournal)
          .values({
            name,
            tagline,
            coverUrl: '',
            themeColor: '#000000',
            ownerId: user.id,
            ownerName: user.nickname,
            allowSubmissions: true,
            isSample: false,
            reviewedByName: '',
            status: 'pending',
            isActive: true,
            rejectReason: '',
          })
          .returning({ id: subjournal.id });
        const created = rows[0];
        if (!created) {
          throw new BadRequestException('提交子刊申请失败，请稍后重试');
        }
        await tx.insert(subjournalEditor).values(
          Array.from(deduped.values()).map((entry) => ({
            subjournalId: created.id,
            userId: entry.userId,
            penNameId: entry.penNameId,
            displayName: entry.displayName,
          })),
        );
        return created.id;
      });
      return this.getPublic(createdId, user);
    } catch (error: unknown) {
      if (error instanceof BadRequestException) throw error;
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('子刊提交冲突，请重试');
      }
      this.logger.error(
        '创建子刊失败',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  async listAdmin(status?: string): Promise<SubjournalSummary[]> {
    const validStatus: ContentStatus | undefined =
      status && isContentStatus(status) ? status : undefined;
    const rows = await this.db
      .select(subjournalSelect)
      .from(subjournal)
      .where(validStatus ? eq(subjournal.status, validStatus) : undefined)
      .orderBy(asc(subjournal.createdAt));
    return this.mapSummaries(rows);
  }

  async review(
    id: string,
    dto: ReviewDto,
    actor: AppUserContext,
  ): Promise<SubjournalSummary> {
    if (!UUID_RE.test(id)) throw new NotFoundException('子刊不存在');
    const reason = dto.rejectReason?.trim() ?? '';
    if (!dto.approve && !reason) {
      throw new BadRequestException('驳回子刊申请需要填写理由');
    }
    const now = new Date();
    const rows = await this.db
      .update(subjournal)
      .set({
        status: dto.approve ? 'approved' : 'rejected',
        rejectReason: dto.approve ? '' : reason,
        isActive: dto.approve ? true : false,
        reviewedBy: actor.id,
        reviewedByName: actor.nickname,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(subjournal.id, id))
      .returning({ id: subjournal.id, name: subjournal.name });
    if (!rows[0]) throw new NotFoundException('子刊不存在');
    const result = await this.db
      .select(subjournalSelect)
      .from(subjournal)
      .where(eq(subjournal.id, id))
      .limit(1);
    const row = result[0];
    if (!row) throw new NotFoundException('子刊不存在');
    await this.auditService.record({
      actor,
      module: 'subjournal',
      action: dto.approve ? 'approve' : 'reject',
      targetType: 'subjournal',
      targetId: id,
      targetTitle: rows[0].name,
      reason: dto.approve ? '' : reason,
    });
    const summaries = await this.mapSummaries([row]);
    return summaries[0];
  }

  async adminUpdate(
    id: string,
    dto: AdminUpdateSubjournalDto,
  ): Promise<SubjournalSummary> {
    if (!UUID_RE.test(id)) throw new NotFoundException('子刊不存在');
    const patch: Partial<typeof subjournal.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('子刊名称不能为空');
      await this.assertNameAvailable(name, id);
      patch.name = name;
    }
    if (dto.tagline !== undefined) {
      const tagline = dto.tagline.trim();
      if (!tagline) throw new BadRequestException('简介不能为空');
      patch.tagline = tagline;
    }
    if (dto.coverUrl !== undefined) {
      const coverUrl = dto.coverUrl.trim();
      if (coverUrl && !/^https?:\/\//i.test(coverUrl)) {
        throw new BadRequestException('封面需为 http(s) 图片地址');
      }
      patch.coverUrl = coverUrl;
    }
    if (dto.isActive !== undefined) {
      patch.isActive = dto.isActive;
    }
    if (Object.keys(patch).length === 1) {
      throw new BadRequestException('没有需要更新的内容');
    }
    const rows = await this.db
      .update(subjournal)
      .set(patch)
      .where(eq(subjournal.id, id))
      .returning({ id: subjournal.id });
    if (!rows[0]) throw new NotFoundException('子刊不存在');
    const result = await this.db
      .select(subjournalSelect)
      .from(subjournal)
      .where(eq(subjournal.id, id))
      .limit(1);
    const row = result[0];
    if (!row) throw new NotFoundException('子刊不存在');
    const summaries = await this.mapSummaries([row]);
    return summaries[0];
  }

  async adminRemove(id: string): Promise<{ id: string }> {
    if (!UUID_RE.test(id)) throw new NotFoundException('子刊不存在');
    const rows = await this.db
      .select({ id: subjournal.id })
      .from(subjournal)
      .where(eq(subjournal.id, id))
      .limit(1);
    if (!rows[0]) throw new NotFoundException('子刊不存在');
    await this.db.transaction(async (tx) => {
      await tx.delete(article).where(eq(article.subjournalId, id));
      await tx.delete(subjournal).where(eq(subjournal.id, id));
    });
    return { id };
  }

  async assertCanPublish(
    subjournalId: string,
  ): Promise<{ id: string; name: string }> {
    const rows = await this.db
      .select({
        id: subjournal.id,
        name: subjournal.name,
        status: subjournal.status,
        isActive: subjournal.isActive,
      })
      .from(subjournal)
      .where(eq(subjournal.id, subjournalId))
      .limit(1);
    const found = rows[0];
    if (
      !found ||
      found.status !== 'approved' ||
      found.isActive !== true
    ) {
      throw new BadRequestException('目标子刊不存在或当前不可投稿');
    }
    return { id: found.id, name: found.name };
  }
}
