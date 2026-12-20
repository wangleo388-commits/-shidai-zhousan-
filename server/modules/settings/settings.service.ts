import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { asc, desc, eq, sql } from 'drizzle-orm';
import {
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_ENTRY_NOTICE,
  DEFAULT_POINT_RULES,
  DEFAULT_SITE_INTRO,
  DEFAULT_SITE_NAME,
  type AdminSettingsResponse,
  type BackgroundImageItem,
  type CreateBackgroundImageRequest,
  type EntryNotice,
  type PointRules,
  type PublicBackgroundImageItem,
  type PublicSettingsResponse,
  type ReorderBackgroundImagesRequest,
  type ResetBackgroundImagesResponse,
  type UpdateBackgroundImageRequest,
  type UpdateEntryNoticeRequest,
  type UpdateSettingsRequest,
} from '@shared/api.interface';
import {
  announcement,
  siteBackgroundImage,
  siteSetting,
} from '@server/database/schema';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapBackgroundImage(
  row: typeof siteBackgroundImage.$inferSelect,
): BackgroundImageItem {
  return {
    id: row.id,
    fileName: row.fileName,
    url: row.downloadUrl,
    filePath: row.filePath,
    bucketId: row.bucketId,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
  };
}

function toPublicBackgroundImage(
  item: BackgroundImageItem,
): PublicBackgroundImageItem {
  return {
    id: item.id,
    fileName: item.fileName,
    url: item.url,
    sortOrder: item.sortOrder,
  };
}

const KEY_SITE_NAME = 'site_name';
const KEY_SITE_INTRO = 'site_intro';
const KEY_ABOUT_CONTENT = 'about_content';
const KEY_CONTACT_CONTENT = 'contact_content';
const KEY_POINT_RULES = 'point_rules';
const KEY_ENTRY_NOTICE = 'entry_notice';

function parseEntryNotice(raw: string | undefined): EntryNotice {
  if (!raw) return { ...DEFAULT_ENTRY_NOTICE };
  try {
    const parsed = JSON.parse(raw) as Partial<EntryNotice>;
    return {
      enabled: parsed.enabled === true,
      title: typeof parsed.title === 'string' ? parsed.title : '',
      content: typeof parsed.content === 'string' ? parsed.content : '',
      version:
        typeof parsed.version === 'number' &&
        Number.isInteger(parsed.version) &&
        parsed.version >= 0
          ? parsed.version
          : 0,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return { ...DEFAULT_ENTRY_NOTICE };
  }
}

function parsePointRules(raw: string | undefined): PointRules {
  if (!raw) return { ...DEFAULT_POINT_RULES };
  try {
    const parsed = JSON.parse(raw) as Partial<Record<keyof PointRules, unknown>>;
    const pick = (value: unknown, fallback: number): number =>
      typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? value
        : fallback;
    return {
      article: pick(parsed.article, DEFAULT_POINT_RULES.article),
      like: pick(parsed.like, DEFAULT_POINT_RULES.like),
      comment: pick(parsed.comment, DEFAULT_POINT_RULES.comment),
      view: pick(parsed.view, DEFAULT_POINT_RULES.view),
    };
  } catch {
    return { ...DEFAULT_POINT_RULES };
  }
}

@Injectable()
export class SettingsService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  private async readMap(): Promise<Map<string, string>> {
    const rows = await this.db
      .select({ key: siteSetting.key, value: siteSetting.value })
      .from(siteSetting);
    const map = new Map<string, string>();
    for (const row of rows) map.set(row.key, row.value);
    return map;
  }

  async getPointRules(): Promise<PointRules> {
    const map = await this.readMap();
    return parsePointRules(map.get(KEY_POINT_RULES));
  }

  async getAdminSettings(): Promise<AdminSettingsResponse> {
    const map = await this.readMap();
    return {
      siteName: map.get(KEY_SITE_NAME) || DEFAULT_SITE_NAME,
      siteIntro: map.get(KEY_SITE_INTRO) || DEFAULT_SITE_INTRO,
      aboutContent: map.get(KEY_ABOUT_CONTENT) || '',
      contactContent: map.get(KEY_CONTACT_CONTENT) || DEFAULT_CONTACT_CONTENT,
      pointRules: parsePointRules(map.get(KEY_POINT_RULES)),
      entryNotice: parseEntryNotice(map.get(KEY_ENTRY_NOTICE)),
    };
  }

  async getEntryNotice(): Promise<EntryNotice> {
    const map = await this.readMap();
    return parseEntryNotice(map.get(KEY_ENTRY_NOTICE));
  }

  async updateEntryNotice(dto: UpdateEntryNoticeRequest): Promise<EntryNotice> {
    const title = (dto.title ?? '').trim();
    const content = (dto.content ?? '').trim();
    if (dto.enabled && (!title || !content)) {
      throw new BadRequestException('启用入站必读公告时，标题与正文均不能为空');
    }
    if (title.length > 80) {
      throw new BadRequestException('入站公告标题最多 80 个字符');
    }
    if (content.length > 4000) {
      throw new BadRequestException('入站公告正文最多 4000 个字符');
    }
    const previous = await this.getEntryNotice();
    const contentChanged =
      previous.title !== title || previous.content !== content;
    const reEnabled = !previous.enabled && dto.enabled;
    const shouldBump =
      dto.bumpVersion === true ||
      (dto.bumpVersion !== false && (contentChanged || reEnabled || previous.version === 0));
    const nextVersion = shouldBump ? previous.version + 1 : previous.version;
    const now = new Date();
    const next: EntryNotice = {
      enabled: dto.enabled,
      title,
      content,
      version: Math.max(nextVersion, dto.enabled ? 1 : previous.version),
      updatedAt: now.toISOString(),
    };
    const serialized = JSON.stringify(next);
    await this.db
      .insert(siteSetting)
      .values({ key: KEY_ENTRY_NOTICE, value: serialized, updatedAt: now })
      .onConflictDoUpdate({
        target: siteSetting.key,
        set: { value: serialized, updatedAt: now },
      });
    return next;
  }

  async getPublicSettings(): Promise<PublicSettingsResponse> {
    const [adminSettings, announcementRows, backgroundRows] = await Promise.all([
      this.getAdminSettings(),
      this.db
        .select({
          id: announcement.id,
          title: announcement.title,
          content: announcement.content,
          pinned: announcement.pinned,
          createdAt: announcement.createdAt,
        })
        .from(announcement)
        .where(eq(announcement.active, true))
        .orderBy(desc(announcement.pinned), desc(announcement.createdAt))
        .limit(20),
      this.db
        .select()
        .from(siteBackgroundImage)
        .where(eq(siteBackgroundImage.isActive, true))
        .orderBy(asc(siteBackgroundImage.sortOrder), asc(siteBackgroundImage.createdAt)),
    ]);
    return {
      ...adminSettings,
      announcements: announcementRows.map((row) => ({
        id: row.id,
        title: row.title,
        content: row.content,
        pinned: row.pinned,
        createdAt: row.createdAt.toISOString(),
      })),
      backgroundImages: backgroundRows.map((row) =>
        toPublicBackgroundImage(mapBackgroundImage(row)),
      ),
    };
  }

  async listBackgroundImages(): Promise<BackgroundImageItem[]> {
    const rows = await this.db
      .select()
      .from(siteBackgroundImage)
      .orderBy(asc(siteBackgroundImage.sortOrder), asc(siteBackgroundImage.createdAt));
    return rows.map((row) => mapBackgroundImage(row));
  }

  async createBackgroundImage(
    dto: CreateBackgroundImageRequest,
  ): Promise<BackgroundImageItem> {
    const fileName = dto.fileName.trim();
    const url = dto.url.trim();
    const filePath = (dto.filePath ?? '').trim();
    const bucketId = (dto.bucketId ?? '').trim();
    const mimeType = (dto.mimeType ?? '').trim();
    const sizeBytes = dto.sizeBytes ?? 0;
    if (!fileName || fileName.length > 200) {
      throw new BadRequestException('图片文件名不能为空且不能超过 200 个字符');
    }
    if (!url || url.length > 2000) {
      throw new BadRequestException('图片地址不能为空');
    }
    if (filePath.length > 1000 || bucketId.length > 128) {
      throw new BadRequestException('图片存储信息不正确');
    }
    if (mimeType.length > 64) {
      throw new BadRequestException('图片类型不正确');
    }
    if (!Number.isInteger(sizeBytes) || sizeBytes < 0 || sizeBytes > 20 * 1024 * 1024) {
      throw new BadRequestException('图片大小不正确');
    }
    const nextRows = await this.db
      .select({
        nextOrder: sql<number>`coalesce(max(${siteBackgroundImage.sortOrder}), -1) + 1`,
      })
      .from(siteBackgroundImage);
    const sortOrder = Number(nextRows[0]?.nextOrder ?? 0);
    const rows = await this.db
      .insert(siteBackgroundImage)
      .values({
        fileName,
        downloadUrl: url,
        filePath,
        bucketId,
        mimeType,
        sizeBytes,
        sortOrder,
        isActive: true,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new BadRequestException('背景图保存失败');
    return mapBackgroundImage(row);
  }

  async updateBackgroundImage(
    id: string,
    dto: UpdateBackgroundImageRequest,
  ): Promise<BackgroundImageItem> {
    if (!UUID_RE.test(id)) throw new NotFoundException('背景图不存在');
    const updates: Partial<typeof siteBackgroundImage.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (dto.isActive !== undefined) updates.isActive = dto.isActive;
    if (dto.sortOrder !== undefined) {
      if (!Number.isInteger(dto.sortOrder) || dto.sortOrder < 0) {
        throw new BadRequestException('排序值不正确');
      }
      updates.sortOrder = dto.sortOrder;
    }
    if (Object.keys(updates).length === 1) {
      throw new BadRequestException('没有需要更新的内容');
    }
    const rows = await this.db
      .update(siteBackgroundImage)
      .set(updates)
      .where(eq(siteBackgroundImage.id, id))
      .returning();
    const row = rows[0];
    if (!row) throw new NotFoundException('背景图不存在');
    return mapBackgroundImage(row);
  }

  async reorderBackgroundImages(
    dto: ReorderBackgroundImagesRequest,
  ): Promise<BackgroundImageItem[]> {
    if (!Array.isArray(dto.items) || dto.items.length === 0) {
      throw new BadRequestException('排序列表不能为空');
    }
    for (const item of dto.items) {
      if (!UUID_RE.test(item.id)) throw new BadRequestException('背景图参数不正确');
      if (!Number.isInteger(item.sortOrder) || item.sortOrder < 0) {
        throw new BadRequestException('排序值不正确');
      }
    }
    const now = new Date();
    await this.db.transaction(async (tx) => {
      for (const item of dto.items) {
        await tx
          .update(siteBackgroundImage)
          .set({ sortOrder: item.sortOrder, updatedAt: now })
          .where(eq(siteBackgroundImage.id, item.id));
      }
    });
    return this.listBackgroundImages();
  }

  async deleteBackgroundImage(id: string): Promise<BackgroundImageItem> {
    if (!UUID_RE.test(id)) throw new NotFoundException('背景图不存在');
    const rows = await this.db
      .delete(siteBackgroundImage)
      .where(eq(siteBackgroundImage.id, id))
      .returning();
    const row = rows[0];
    if (!row) throw new NotFoundException('背景图不存在');
    return mapBackgroundImage(row);
  }

  async resetBackgroundImages(): Promise<ResetBackgroundImagesResponse> {
    const rows = await this.db.delete(siteBackgroundImage).returning();
    return { removed: rows.map((row) => mapBackgroundImage(row)) };
  }

  async updateSettings(dto: UpdateSettingsRequest): Promise<AdminSettingsResponse> {
    const updates: Array<{ key: string; value: string }> = [];
    if (dto.siteName !== undefined) {
      const name = dto.siteName.trim();
      if (!name) throw new BadRequestException('站点名称不能为空');
      if (name.length > 30) {
        throw new BadRequestException('站点名称最多 30 个字符');
      }
      updates.push({ key: KEY_SITE_NAME, value: name });
    }
    if (dto.siteIntro !== undefined) {
      const intro = dto.siteIntro.trim();
      if (!intro) throw new BadRequestException('网站介绍不能为空');
      if (intro.length > 500) {
        throw new BadRequestException('网站介绍最多 500 个字符');
      }
      updates.push({ key: KEY_SITE_INTRO, value: intro });
    }
    if (dto.aboutContent !== undefined) {
      const about = dto.aboutContent.trim();
      if (about.length > 20000) {
        throw new BadRequestException('关于内容最多 20000 个字符');
      }
      updates.push({ key: KEY_ABOUT_CONTENT, value: about });
    }
    if (dto.contactContent !== undefined) {
      const contact = dto.contactContent.trim();
      if (contact.length > 2000) {
        throw new BadRequestException('联系文本最多 2000 个字符');
      }
      updates.push({ key: KEY_CONTACT_CONTENT, value: contact });
    }
    if (dto.pointRules !== undefined) {
      const rules = dto.pointRules;
      const entries: Array<[keyof PointRules, unknown]> = [
        ['article', rules.article],
        ['like', rules.like],
        ['comment', rules.comment],
        ['view', rules.view],
      ];
      const normalized: PointRules = { ...DEFAULT_POINT_RULES };
      for (const [key, value] of entries) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
          throw new BadRequestException('积分权重需为数字');
        }
        if (value < 0 || value > 1000) {
          throw new BadRequestException('积分权重需在 0 到 1000 之间');
        }
        normalized[key] = value;
      }
      updates.push({ key: KEY_POINT_RULES, value: JSON.stringify(normalized) });
    }
    if (updates.length === 0) {
      throw new BadRequestException('没有需要更新的内容');
    }
    const now = new Date();
    for (const update of updates) {
      await this.db
        .insert(siteSetting)
        .values({ key: update.key, value: update.value, updatedAt: now })
        .onConflictDoUpdate({
          target: siteSetting.key,
          set: { value: update.value, updatedAt: now },
        });
    }
    return this.getAdminSettings();
  }
}
