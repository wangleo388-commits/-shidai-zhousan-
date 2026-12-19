import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { asc, desc, eq, inArray } from 'drizzle-orm';
import { randomInt } from 'node:crypto';
import {
  isActivityStatus,
  type ActivityAwardItem,
  type ActivityItem,
  type AdminSettingsResponse,
  type AnnouncementItem,
  type BackgroundImageItem,
  type CreateBackgroundImageRequest,
  type EntryNotice,
  type InviteCodeItem,
  type ReorderBackgroundImagesRequest,
  type ResetBackgroundImagesResponse,
  type UpdateBackgroundImageRequest,
  type UpdateEntryNoticeRequest,
  type UpdateSettingsRequest,
} from '@shared/api.interface';
import {
  activity,
  activityAward,
  announcement,
  appUser,
  inviteCode,
  penName,
} from '@server/database/schema';
import { extractPostgresErrorCode } from '@server/modules/auth/auth.types';
import { AuditService, type AuditActor } from '@server/modules/audit/audit.service';
import { SettingsService } from '@server/modules/settings/settings.service';
import type {
  AwardActivityDto,
  CreateActivityDto,
  CreateAnnouncementDto,
  CreateInviteCodeDto,
  UpdateActivityDto,
  UpdateAnnouncementDto,
  UpdateInviteCodeDto,
} from './admin.dto';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateInviteCode(): string {
  let result = '';
  for (let index = 0; index < 8; index += 1) {
    result += CODE_CHARS[randomInt(0, CODE_CHARS.length)];
  }
  return result;
}

function mapInviteCode(row: typeof inviteCode.$inferSelect): InviteCodeItem {
  const now = Date.now();
  return {
    id: row.id,
    code: row.code,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    active: row.active,
    note: row.note,
    createdAt: row.createdAt.toISOString(),
    expired: row.expiresAt ? row.expiresAt.getTime() <= now : false,
  };
}

@Injectable()
export class AdminSiteService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
  ) {}

  async listInviteCodes(): Promise<InviteCodeItem[]> {
    const rows = await this.db
      .select()
      .from(inviteCode)
      .orderBy(desc(inviteCode.createdAt))
      .limit(200);
    return rows.map((row) => mapInviteCode(row));
  }

  async createInviteCode(dto: CreateInviteCodeDto): Promise<InviteCodeItem> {
    let expiresAt: Date | null = null;
    if (dto.expiresAt) {
      const parsed = new Date(dto.expiresAt);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('有效期格式不正确');
      }
      if (parsed.getTime() <= Date.now()) {
        throw new BadRequestException('有效期需晚于当前时间');
      }
      expiresAt = parsed;
    }
    const note = dto.note?.trim() ?? '';
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = generateInviteCode();
      try {
        const rows = await this.db
          .insert(inviteCode)
          .values({
            code,
            maxUses: dto.maxUses,
            usedCount: 0,
            expiresAt,
            active: true,
            note,
          })
          .returning();
        const created = rows[0];
        if (!created) {
          throw new BadRequestException('生成邀请码失败，请稍后重试');
        }
        return mapInviteCode(created);
      } catch (error: unknown) {
        if (extractPostgresErrorCode(error) === '23505') continue;
        throw error;
      }
    }
    throw new BadRequestException('生成邀请码失败，请重试');
  }

  async updateInviteCode(
    id: string,
    dto: UpdateInviteCodeDto,
  ): Promise<InviteCodeItem> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('邀请码不存在');
    const rows = await this.db
      .update(inviteCode)
      .set({ active: dto.active, updatedAt: new Date() })
      .where(eq(inviteCode.id, id))
      .returning();
    const updated = rows[0];
    if (!updated) throw new NotFoundException('邀请码不存在');
    return mapInviteCode(updated);
  }

  private mapAnnouncement(row: typeof announcement.$inferSelect): AnnouncementItem {
    return {
      id: row.id,
      title: row.title,
      content: row.content,
      pinned: row.pinned,
      active: row.active,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async listAnnouncements(): Promise<AnnouncementItem[]> {
    const rows = await this.db
      .select()
      .from(announcement)
      .orderBy(desc(announcement.pinned), desc(announcement.createdAt))
      .limit(100);
    return rows.map((row) => this.mapAnnouncement(row));
  }

  async createAnnouncement(
    dto: CreateAnnouncementDto,
  ): Promise<AnnouncementItem> {
    const title = dto.title.trim();
    const content = dto.content.trim();
    if (!title) throw new BadRequestException('公告标题不能为空');
    if (!content) throw new BadRequestException('公告内容不能为空');
    const rows = await this.db
      .insert(announcement)
      .values({
        title,
        content,
        pinned: dto.pinned ?? false,
        active: true,
      })
      .returning();
    const created = rows[0];
    if (!created) throw new BadRequestException('发布公告失败');
    return this.mapAnnouncement(created);
  }

  async updateAnnouncement(
    id: string,
    dto: UpdateAnnouncementDto,
  ): Promise<AnnouncementItem> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('公告不存在');
    const patch: Partial<typeof announcement.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) throw new BadRequestException('公告标题不能为空');
      patch.title = title;
    }
    if (dto.content !== undefined) {
      const content = dto.content.trim();
      if (!content) throw new BadRequestException('公告内容不能为空');
      patch.content = content;
    }
    if (dto.pinned !== undefined) patch.pinned = dto.pinned;
    if (dto.active !== undefined) patch.active = dto.active;
    if (Object.keys(patch).length === 1) {
      throw new BadRequestException('没有需要更新的内容');
    }
    const rows = await this.db
      .update(announcement)
      .set(patch)
      .where(eq(announcement.id, id))
      .returning();
    const updated = rows[0];
    if (!updated) throw new NotFoundException('公告不存在');
    return this.mapAnnouncement(updated);
  }

  async deleteAnnouncement(id: string): Promise<{ id: string }> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('公告不存在');
    const rows = await this.db
      .delete(announcement)
      .where(eq(announcement.id, id))
      .returning({ id: announcement.id });
    if (!rows[0]) throw new NotFoundException('公告不存在');
    return { id: rows[0].id };
  }

  async listActivities(): Promise<ActivityItem[]> {
    const rows = await this.db
      .select()
      .from(activity)
      .orderBy(desc(activity.startAt), desc(activity.createdAt))
      .limit(100);
    const ids = rows.map((row) => row.id);
    const awardMap = new Map<string, ActivityAwardItem[]>();
    if (ids.length > 0) {
      const awardRows = await this.db
        .select()
        .from(activityAward)
        .where(inArray(activityAward.activityId, ids))
        .orderBy(desc(activityAward.createdAt));
      for (const row of awardRows) {
        const list = awardMap.get(row.activityId) ?? [];
        list.push({
          id: row.id,
          activityId: row.activityId,
          userId: row.userId,
          penNameId: row.penNameId,
          penName: row.penName,
          points: row.points,
          note: row.note,
          createdAt: row.createdAt.toISOString(),
        });
        awardMap.set(row.activityId, list);
      }
    }
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      status: isActivityStatus(row.status) ? row.status : 'ongoing',
      participationPoints: row.participationPoints,
      excellencePoints: row.excellencePoints,
      createdAt: row.createdAt.toISOString(),
      awards: awardMap.get(row.id) ?? [],
    }));
  }

  private validateActivityDates(startAt: Date, endAt: Date): void {
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new BadRequestException('活动时间格式不正确');
    }
    if (endAt.getTime() <= startAt.getTime()) {
      throw new BadRequestException('结束时间需晚于开始时间');
    }
  }

  async createActivity(dto: CreateActivityDto): Promise<ActivityItem> {
    const title = dto.title.trim();
    if (!title) throw new BadRequestException('活动标题不能为空');
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    this.validateActivityDates(startAt, endAt);
    const rows = await this.db
      .insert(activity)
      .values({
        title,
        description: dto.description.trim(),
        startAt,
        endAt,
        status: dto.status,
        participationPoints: dto.participationPoints,
        excellencePoints: dto.excellencePoints,
      })
      .returning();
    const created = rows[0];
    if (!created) throw new BadRequestException('创建活动失败');
    const items = await this.listActivities();
    const found = items.find((item) => item.id === created.id);
    if (!found) throw new NotFoundException('活动不存在');
    return found;
  }

  async updateActivity(
    id: string,
    dto: UpdateActivityDto,
  ): Promise<ActivityItem> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('活动不存在');
    const existingRows = await this.db
      .select()
      .from(activity)
      .where(eq(activity.id, id))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) throw new NotFoundException('活动不存在');

    const patch: Partial<typeof activity.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) throw new BadRequestException('活动标题不能为空');
      patch.title = title;
    }
    if (dto.description !== undefined) {
      patch.description = dto.description.trim();
    }
    const nextStart = dto.startAt ? new Date(dto.startAt) : existing.startAt;
    const nextEnd = dto.endAt ? new Date(dto.endAt) : existing.endAt;
    if (dto.startAt !== undefined || dto.endAt !== undefined) {
      this.validateActivityDates(nextStart, nextEnd);
      patch.startAt = nextStart;
      patch.endAt = nextEnd;
    }
    if (dto.status !== undefined) patch.status = dto.status;
    if (dto.participationPoints !== undefined) {
      patch.participationPoints = dto.participationPoints;
    }
    if (dto.excellencePoints !== undefined) {
      patch.excellencePoints = dto.excellencePoints;
    }
    if (Object.keys(patch).length === 1) {
      throw new BadRequestException('没有需要更新的内容');
    }
    await this.db.update(activity).set(patch).where(eq(activity.id, id));
    const items = await this.listActivities();
    const found = items.find((item) => item.id === id);
    if (!found) throw new NotFoundException('活动不存在');
    return found;
  }

  async deleteActivity(id: string): Promise<{ id: string }> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('活动不存在');
    const rows = await this.db
      .delete(activity)
      .where(eq(activity.id, id))
      .returning({ id: activity.id });
    if (!rows[0]) throw new NotFoundException('活动不存在');
    return { id: rows[0].id };
  }

  async awardActivity(
    activityId: string,
    dto: AwardActivityDto,
  ): Promise<ActivityAwardItem> {
    if (!UUID_PATTERN.test(activityId)) {
      throw new NotFoundException('活动不存在');
    }
    const activityRows = await this.db
      .select({ id: activity.id })
      .from(activity)
      .where(eq(activity.id, activityId))
      .limit(1);
    if (!activityRows[0]) throw new NotFoundException('活动不存在');
    if (!UUID_PATTERN.test(dto.penNameId)) {
      throw new BadRequestException('请选择要发放积分的笔名');
    }
    const penRows = await this.db
      .select({
        id: penName.id,
        name: penName.name,
        userId: penName.userId,
        ownerStatus: appUser.status,
      })
      .from(penName)
      .innerJoin(appUser, eq(penName.userId, appUser.id))
      .where(eq(penName.id, dto.penNameId))
      .limit(1);
    const pen = penRows[0];
    if (!pen || pen.ownerStatus !== 'approved') {
      throw new BadRequestException('所选笔名不存在或账号不可用');
    }
    const rows = await this.db
      .insert(activityAward)
      .values({
        activityId,
        userId: pen.userId,
        penNameId: pen.id,
        penName: pen.name,
        points: dto.points,
        note: dto.note?.trim() ?? '',
      })
      .returning();
    const created = rows[0];
    if (!created) throw new BadRequestException('发放积分失败');
    return {
      id: created.id,
      activityId: created.activityId,
      userId: created.userId,
      penNameId: created.penNameId,
      penName: created.penName,
      points: created.points,
      note: created.note,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async deleteAward(id: string): Promise<{ id: string }> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('发放记录不存在');
    const rows = await this.db
      .delete(activityAward)
      .where(eq(activityAward.id, id))
      .returning({ id: activityAward.id });
    if (!rows[0]) throw new NotFoundException('发放记录不存在');
    return { id: rows[0].id };
  }

  getSettings(): Promise<AdminSettingsResponse> {
    return this.settingsService.getAdminSettings();
  }

  updateSettings(dto: UpdateSettingsRequest): Promise<AdminSettingsResponse> {
    return this.settingsService.updateSettings(dto);
  }

  async updateEntryNotice(
    dto: UpdateEntryNoticeRequest,
    actor: AuditActor,
  ): Promise<EntryNotice> {
    const updated = await this.settingsService.updateEntryNotice(dto);
    const statusText = updated.enabled ? '启用' : '关闭';
    await this.auditService.record({
      actor,
      module: 'entry_notice',
      action: 'update',
      targetType: 'entry_notice',
      targetTitle: updated.title || '入站必读公告',
      reason: `${statusText}入站必读公告（v${updated.version}）`,
    });
    return updated;
  }

  listBackgroundImages(): Promise<BackgroundImageItem[]> {
    return this.settingsService.listBackgroundImages();
  }

  createBackgroundImage(
    dto: CreateBackgroundImageRequest,
  ): Promise<BackgroundImageItem> {
    return this.settingsService.createBackgroundImage(dto);
  }

  updateBackgroundImage(
    id: string,
    dto: UpdateBackgroundImageRequest,
  ): Promise<BackgroundImageItem> {
    return this.settingsService.updateBackgroundImage(id, dto);
  }

  reorderBackgroundImages(
    dto: ReorderBackgroundImagesRequest,
  ): Promise<BackgroundImageItem[]> {
    return this.settingsService.reorderBackgroundImages(dto);
  }

  deleteBackgroundImage(id: string): Promise<BackgroundImageItem> {
    return this.settingsService.deleteBackgroundImage(id);
  }

  resetBackgroundImages(): Promise<ResetBackgroundImagesResponse> {
    return this.settingsService.resetBackgroundImages();
  }
}
