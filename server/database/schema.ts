/* eslint-disable */
/** auto generated, do not edit */
import { sql } from 'drizzle-orm';
import { boolean, foreignKey, index, integer, pgTable, text, uniqueIndex, uuid, varchar, customType } from "drizzle-orm/pg-core"

export const customTimestamptz = customType<{
  data: Date;
  driverData: string;
  config: { precision?: number };
}>({
  dataType(config) {
    const precision = typeof config?.precision !== 'undefined'
      ? ` (${config.precision})`
      : '';
    return `timestamptz${precision}`;
  },
  toDriver(value: Date | string | number) {
    if (value == null) return value as any;
    if (typeof value === 'number') return new Date(value).toISOString();
    if (typeof value === 'string') return value;
    if (value instanceof Date) return value.toISOString();
    throw new Error('Invalid timestamp value');
  },
  fromDriver(value: string | Date): Date {
    if (value instanceof Date) return value;
    return new Date(value);
  },
});

export const userProfile = customType<{
  data: string;
  driverData: string;
}>({
  dataType() {
    return 'user_profile';
  },
  toDriver(value: string) {
    return sql`ROW(${value})::user_profile`;
  },
  fromDriver(value: string) {
    const [userId] = value.slice(1, -1).split(',');
    return userId.trim();
  },
});

export type FileAttachment = {
  bucket_id: string;
  file_path: string;
};

export const fileAttachment = customType<{
  data: FileAttachment;
  driverData: string;
}>({
  dataType() {
    return 'file_attachment';
  },
  toDriver(value: FileAttachment) {
    return sql`ROW(${value.bucket_id},${value.file_path})::file_attachment`;
  },
  fromDriver(value: string): FileAttachment {
    const [bucketId, filePath] = value.slice(1, -1).split(',');
    return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
  },
});

export function escapeLiteral(str: string): string {
  return "'" + str.replace(/'/g, "''") + "'";
}

export const userProfileArray = customType<{
  data: string[];
  driverData: string;
}>({
  dataType() {
    return 'user_profile[]';
  },
  toDriver(value: string[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::user_profile[]`;
    }
    const elements = value.map(id => `ROW(${escapeLiteral(id)})::user_profile`).join(',');
    return sql.raw(`ARRAY[${elements}]::user_profile[]`);
  },
  fromDriver(value: string): string[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => m.slice(1, -1).split(',')[0].trim());
  },
});

export const fileAttachmentArray = customType<{
  data: FileAttachment[];
  driverData: string;
}>({
  dataType() {
    return 'file_attachment[]';
  },
  toDriver(value: FileAttachment[]) {
    if (!value || value.length === 0) {
      return sql`'{}'::file_attachment[]`;
    }
    const elements = value.map(f =>
      `ROW(${escapeLiteral(f.bucket_id)},${escapeLiteral(f.file_path)})::file_attachment`
    ).join(',');
    return sql.raw(`ARRAY[${elements}]::file_attachment[]`);
  },
  fromDriver(value: string): FileAttachment[] {
    if (!value || value === '{}') return [];
    const inner = value.slice(1, -1);
    const matches = inner.match(/\([^)]*\)/g) || [];
    return matches.map(m => {
      const [bucketId, filePath] = m.slice(1, -1).split(',');
      return { bucket_id: bucketId.trim(), file_path: filePath.trim() };
    });
  },
});

export const siteBackgroundImage = pgTable("site_background_image", {
  id: uuid("id").primaryKey().defaultRandom(),
  fileName: varchar("file_name", { length: 200 }).notNull(),
  downloadUrl: text("download_url").notNull(),
  filePath: text("file_path").notNull(),
  bucketId: varchar("bucket_id", { length: 128 }).notNull(),
  mimeType: varchar("mime_type", { length: 64 }).notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`NULL`),
}, (table) => [
  index("idx_site_background_image_order").on(table.sortOrder, table.createdAt),
]);

export const adminAuditLog = pgTable("admin_audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").notNull(),
  actorName: varchar("actor_name", { length: 50 }).notNull(),
  actorRole: varchar("actor_role", { length: 20 }).notNull().default('admin'),
  module: varchar("module", { length: 30 }).notNull(),
  action: varchar("action", { length: 20 }).notNull(),
  targetType: varchar("target_type", { length: 30 }).notNull(),
  targetId: uuid("target_id"),
  targetTitle: varchar("target_title", { length: 200 }).notNull(),
  reason: varchar("reason", { length: 300 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`NULL`),
}, (table) => [
  index("idx_admin_audit_created").on(table.createdAt),
  index("idx_admin_audit_module").on(table.module, table.createdAt),
]);

export const adminPermission = pgTable("admin_permission", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique(),
  canReviewRegistrations: boolean("can_review_registrations").notNull().default(false),
  canReviewArticles: boolean("can_review_articles").notNull().default(false),
  canReviewSubjournals: boolean("can_review_subjournals").notNull().default(false),
  canModerateComments: boolean("can_moderate_comments").notNull().default(false),
  grantedBy: uuid("granted_by").notNull(),
  grantedByName: varchar("granted_by_name", { length: 50 }).notNull(),
  grantedAt: customTimestamptz("granted_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`NULL`),
}, (table) => [
  uniqueIndex("admin_permission_user_id_key").on(table.userId),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "admin_permission_user_id_fkey",
  }).onDelete("cascade"),
]);

export const siteSetting = pgTable("site_setting", {
  key: varchar("key", { length: 50 }).primaryKey(),
  value: text("value").notNull(),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const loginRecord = pgTable("login_record", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  username: varchar("username", { length: 50 }).notNull(),
  ip: varchar("ip", { length: 64 }).notNull(),
  userAgent: varchar("user_agent", { length: 300 }).notNull(),
  success: boolean("success").notNull().default(false),
  reason: varchar("reason", { length: 120 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_login_record_user").on(table.userId, table.createdAt),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "login_record_user_id_fkey",
  }).onDelete("set null"),
]);

export const activityAward = pgTable("activity_award", {
  id: uuid("id").primaryKey().defaultRandom(),
  activityId: uuid("activity_id").notNull(),
  userId: uuid("user_id").notNull(),
  penNameId: uuid("pen_name_id").notNull(),
  penName: varchar("pen_name", { length: 40 }).notNull(),
  points: integer("points").notNull(),
  note: varchar("note", { length: 200 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_activity_award_activity").on(table.activityId),
  index("idx_activity_award_pen_name").on(table.penNameId),
  foreignKey({
    columns: [table.penNameId],
    foreignColumns: [penName.id],
    name: "activity_award_pen_name_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "activity_award_user_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.activityId],
    foreignColumns: [activity.id],
    name: "activity_award_activity_id_fkey",
  }).onDelete("cascade"),
]);

export const activity = pgTable("activity", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 120 }).notNull(),
  description: text("description").notNull(),
  startAt: customTimestamptz("start_at", { precision: 3 }).notNull(),
  endAt: customTimestamptz("end_at", { precision: 3 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default('ongoing'),
  participationPoints: integer("participation_points").notNull().default(0),
  excellencePoints: integer("excellence_points").notNull().default(0),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const announcement = pgTable("announcement", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 120 }).notNull(),
  content: text("content").notNull(),
  pinned: boolean("pinned").notNull().default(false),
  active: boolean("active").notNull().default(true),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const articleView = pgTable("article_view", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id").notNull(),
  viewerKey: varchar("viewer_key", { length: 80 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("article_view_article_viewer_unique").on(table.articleId, table.viewerKey),
  index("idx_article_view_article").on(table.articleId),
  foreignKey({
    columns: [table.articleId],
    foreignColumns: [article.id],
    name: "article_view_article_id_fkey",
  }).onDelete("cascade"),
]);

export const subjournalEditor = pgTable("subjournal_editor", {
  id: uuid("id").primaryKey().defaultRandom(),
  subjournalId: uuid("subjournal_id").notNull(),
  userId: uuid("user_id").notNull(),
  penNameId: uuid("pen_name_id"),
  displayName: varchar("display_name", { length: 60 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_subjournal_editor_subjournal").on(table.subjournalId),
  index("idx_subjournal_editor_user").on(table.userId),
  foreignKey({
    columns: [table.penNameId],
    foreignColumns: [penName.id],
    name: "subjournal_editor_pen_name_id_fkey",
  }).onDelete("set null"),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "subjournal_editor_user_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.subjournalId],
    foreignColumns: [subjournal.id],
    name: "subjournal_editor_subjournal_id_fkey",
  }).onDelete("cascade"),
]);

export const penName = pgTable("pen_name", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  name: varchar("name", { length: 40 }).notNull().unique(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("pen_name_name_unique").on(table.name),
  index("idx_pen_name_user").on(table.userId),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "pen_name_user_id_fkey",
  }).onDelete("cascade"),
]);

export const articleComment = pgTable("article_comment", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id").notNull(),
  userId: uuid("user_id").notNull(),
  authorName: varchar("author_name", { length: 50 }).notNull(),
  content: varchar("content", { length: 1000 }).notNull(),
  // 子评论：指向所属的一级评论，NULL 表示一级评论
  parentId: uuid("parent_id"),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_article_comment_article_created").on(table.articleId, table.createdAt),
  index("idx_article_comment_parent").on(table.parentId),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "article_comment_user_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.articleId],
    foreignColumns: [article.id],
    name: "article_comment_article_id_fkey",
  }).onDelete("cascade"),
]);

export const articleLike = pgTable("article_like", {
  id: uuid("id").primaryKey().defaultRandom(),
  articleId: uuid("article_id").notNull(),
  userId: uuid("user_id").notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("article_like_article_user_unique").on(table.articleId, table.userId),
  index("idx_article_like_article").on(table.articleId),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "article_like_user_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.articleId],
    foreignColumns: [article.id],
    name: "article_like_article_id_fkey",
  }).onDelete("cascade"),
]);

export const subjournal = pgTable("subjournal", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 60 }).notNull(),
  tagline: varchar("tagline", { length: 200 }).notNull(),
  themeColor: varchar("theme_color", { length: 20 }).notNull().default('#000000'),
  ownerId: uuid("owner_id").notNull(),
  ownerName: varchar("owner_name", { length: 50 }).notNull(),
  allowSubmissions: boolean("allow_submissions").notNull().default(true),
  isSample: boolean("is_sample").notNull().default(false),
  status: varchar("status", { length: 20 }).notNull().default('approved'),
  isActive: boolean("is_active").notNull().default(true),
  rejectReason: varchar("reject_reason", { length: 300 }).notNull(),
  coverUrl: varchar("cover_url", { length: 500 }).notNull(),
  reviewedBy: uuid("reviewed_by"),
  reviewedByName: varchar("reviewed_by_name", { length: 50 }).notNull(),
  reviewedAt: customTimestamptz("reviewed_at", { precision: 3 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`NULL`),
}, (table) => [
  index("idx_subjournal_owner").on(table.ownerId),
  foreignKey({
    columns: [table.ownerId],
    foreignColumns: [appUser.id],
    name: "subjournal_owner_id_fkey",
  }),
]);

export const inviteCode = pgTable("invite_code", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  maxUses: integer("max_uses").notNull().default(1),
  usedCount: integer("used_count").notNull().default(0),
  expiresAt: customTimestamptz("expires_at", { precision: 3 }),
  active: boolean("active").notNull().default(true),
  note: varchar("note", { length: 200 }).notNull(),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`NULL`),
}, (table) => [
  uniqueIndex("invite_code_code_key").on(table.code),
]);

export const article = pgTable("article", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 200 }).notNull(),
  content: text("content").notNull(),
  excerpt: varchar("excerpt", { length: 300 }).notNull(),
  columnKey: varchar("column_key", { length: 50 }).notNull(),
  authorId: uuid("author_id").notNull(),
  authorName: varchar("author_name", { length: 50 }).notNull(),
  isSample: boolean("is_sample").notNull().default(false),
  publishedAt: customTimestamptz("published_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  subjournalId: uuid("subjournal_id").notNull(),
  isTakenDown: boolean("is_taken_down").notNull().default(false),
  penNameId: uuid("pen_name_id"),
  penName: varchar("pen_name", { length: 40 }).notNull(),
  category: varchar("category", { length: 40 }).notNull(),
  coverUrl: varchar("cover_url", { length: 500 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default('approved'),
  rejectReason: varchar("reject_reason", { length: 300 }).notNull(),
  viewCount: integer("view_count").notNull().default(0),
  approvedAt: customTimestamptz("approved_at", { precision: 3 }),
  reviewedBy: uuid("reviewed_by"),
  reviewedByName: varchar("reviewed_by_name", { length: 50 }).notNull(),
  reviewedAt: customTimestamptz("reviewed_at", { precision: 3 }),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`NULL`),
}, (table) => [
  index("idx_article_published_at").on(table.publishedAt),
  index("idx_article_column_published").on(table.columnKey, table.publishedAt),
  index("idx_article_author_published").on(table.authorId, table.publishedAt),
  index("idx_article_subjournal_published").on(table.subjournalId, table.publishedAt),
  index("idx_article_status_published").on(table.status, table.publishedAt),
  index("idx_article_pen_name").on(table.penNameId),
  foreignKey({
    columns: [table.penNameId],
    foreignColumns: [penName.id],
    name: "article_pen_name_id_fkey",
  }).onDelete("set null"),
  foreignKey({
    columns: [table.subjournalId],
    foreignColumns: [subjournal.id],
    name: "article_subjournal_id_fkey",
  }),
  foreignKey({
    columns: [table.authorId],
    foreignColumns: [appUser.id],
    name: "article_author_id_fkey",
  }),
]);

export const appUser = pgTable("app_user", {
  id: uuid("id").primaryKey().defaultRandom(),
  username: varchar("username", { length: 50 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  nickname: varchar("nickname", { length: 50 }).notNull(),
  role: varchar("role", { length: 20 }).notNull().default('user'),
  email: varchar("email", { length: 120 }).notNull(),
  accountType: varchar("account_type", { length: 20 }).notNull().default('browse'),
  status: varchar("status", { length: 20 }).notNull().default('approved'),
  rejectReason: varchar("reject_reason", { length: 300 }).notNull(),
  reviewedAt: customTimestamptz("reviewed_at", { precision: 3 }),
  theme: varchar("theme", { length: 20 }).notNull().default('default'),
  reviewedBy: uuid("reviewed_by"),
  reviewedByName: varchar("reviewed_by_name", { length: 50 }).notNull(),
  contactInfo: varchar("contact_info", { length: 120 }).notNull(),
  showEmail: boolean("show_email").notNull().default(true),
  showContact: boolean("show_contact").notNull().default(true),
  // 虚拟用户标记（仅后台可见，用于模拟浏览与点赞）
  isVirtual: boolean("is_virtual").notNull().default(false),
  // 注册时使用的邀请码（后台用户管理可见）
  inviteCode: varchar("invite_code", { length: 50 }).notNull().default(''),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Creator (auto-filled, do not modify)
  createdBy: userProfile("_created_by").default(sql`NULL`),
  // System field: Update time (auto-filled, do not modify)
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  // System field: Updater (auto-filled, do not modify)
  updatedBy: userProfile("_updated_by").default(sql`NULL`),
}, (table) => [
  uniqueIndex("app_user_username_key").on(table.username),
]);

// ===== 投票模块（本地新增，非平台导出） =====
export const poll = pgTable("poll", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 120 }).notNull(),
  description: text("description").notNull().default(''),
  status: varchar("status", { length: 20 }).notNull().default('ongoing'),
  multiple: boolean("multiple").notNull().default(false),
  maxChoices: integer("max_choices").notNull().default(1),
  closesAt: customTimestamptz("closes_at", { precision: 3 }),
  createdByName: varchar("created_by_name", { length: 60 }).notNull().default(''),
  sourceRequestId: uuid("source_request_id"),
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const pollOption = pgTable("poll_option", {
  id: uuid("id").primaryKey().defaultRandom(),
  pollId: uuid("poll_id").notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const pollVote = pgTable("poll_vote", {
  id: uuid("id").primaryKey().defaultRandom(),
  pollId: uuid("poll_id").notNull(),
  optionId: uuid("option_id").notNull(),
  userId: uuid("user_id").notNull(),
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const pollRequest = pgTable("poll_request", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  applicantName: varchar("applicant_name", { length: 60 }).notNull().default(''),
  title: varchar("title", { length: 120 }).notNull(),
  description: text("description").notNull().default(''),
  options: text("options").notNull().default('[]'),
  multiple: boolean("multiple").notNull().default(false),
  status: varchar("status", { length: 20 }).notNull().default('pending'),
  reviewNote: varchar("review_note", { length: 200 }).notNull().default(''),
  reviewedByName: varchar("reviewed_by_name", { length: 60 }).notNull().default(''),
  pollId: uuid("poll_id"),
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

// ===== 虚拟用户互动（本地新增，非平台导出） =====
export const virtualArticlePlan = pgTable("virtual_article_plan", {
  articleId: uuid("article_id").primaryKey(),
  targetViews: integer("target_views").notNull().default(0),
  targetLikes: integer("target_likes").notNull().default(0),
  viewsDone: integer("views_done").notNull().default(0),
  likesDone: integer("likes_done").notNull().default(0),
  nextLikeAt: customTimestamptz("next_like_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  nextRevisitAt: customTimestamptz("next_revisit_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: customTimestamptz("_updated_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const notification = pgTable("notification", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  type: varchar("type", { length: 20 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  content: text("content").notNull().default(''),
  articleId: uuid("article_id"),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_notification_user_created").on(table.userId, table.createdAt),
  index("idx_notification_user_unread").on(table.userId, table.isRead),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "notification_user_id_fkey",
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.articleId],
    foreignColumns: [article.id],
    name: "notification_article_id_fkey",
  }).onDelete("set null"),
]);

export const siteAccessLog = pgTable("site_access_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  ip: varchar("ip", { length: 64 }).notNull(),
  userId: uuid("user_id"),
  path: varchar("path", { length: 255 }).notNull().default('/'),
  userAgent: varchar("user_agent", { length: 300 }).notNull().default(''),
  // System field: Creation time (auto-filled, do not modify)
  createdAt: customTimestamptz("_created_at", { precision: 3 }).notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index("idx_site_access_log_created").on(table.createdAt),
  index("idx_site_access_log_user").on(table.userId, table.createdAt),
  foreignKey({
    columns: [table.userId],
    foreignColumns: [appUser.id],
    name: "site_access_log_user_id_fkey",
  }).onDelete("set null"),
]);

// table aliases
export const activityTable = activity;
export const activityAwardTable = activityAward;
export const adminAuditLogTable = adminAuditLog;
export const adminPermissionTable = adminPermission;
export const announcementTable = announcement;
export const appUserTable = appUser;
export const articleTable = article;
export const articleCommentTable = articleComment;
export const articleLikeTable = articleLike;
export const articleViewTable = articleView;
export const inviteCodeTable = inviteCode;
export const loginRecordTable = loginRecord;
export const notificationTable = notification;
export const penNameTable = penName;
export const siteBackgroundImageTable = siteBackgroundImage;
export const siteSettingTable = siteSetting;
export const siteAccessLogTable = siteAccessLog;
export const subjournalTable = subjournal;
export const subjournalEditorTable = subjournalEditor;
