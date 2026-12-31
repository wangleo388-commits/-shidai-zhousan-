/* 前后端共享类型 —— 时代周三 */

export const USER_ROLES = ['user', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const isUserRole = (value: string): value is UserRole =>
  (USER_ROLES as readonly string[]).includes(value);
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  user: '普通用户',
  admin: '超级管理员',
};

export const ACCOUNT_TYPES = ['browse', 'creator'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export const isAccountType = (value: string): value is AccountType =>
  (ACCOUNT_TYPES as readonly string[]).includes(value);
export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  browse: '浏览账户',
  creator: '创作账户',
};

export const USER_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'banned',
] as const;
export type UserStatus = (typeof USER_STATUSES)[number];
export const isUserStatus = (value: string): value is UserStatus =>
  (USER_STATUSES as readonly string[]).includes(value);
export const USER_STATUS_LABELS: Record<UserStatus, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已驳回',
  banned: '已封禁',
};

export const CONTENT_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export const isContentStatus = (value: string): value is ContentStatus =>
  (CONTENT_STATUSES as readonly string[]).includes(value);
export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已驳回',
};

export const ACTIVITY_STATUSES = ['ongoing', 'ended'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];
export const isActivityStatus = (value: string): value is ActivityStatus =>
  (ACTIVITY_STATUSES as readonly string[]).includes(value);
export const ACTIVITY_STATUS_LABELS: Record<ActivityStatus, string> = {
  ongoing: '进行中',
  ended: '已结束',
};

export const LEADERBOARD_RANGES = ['all', 'week'] as const;
export type LeaderboardRange = (typeof LEADERBOARD_RANGES)[number];
export const LEADERBOARD_RANGE_LABELS: Record<LeaderboardRange, string> = {
  all: '总榜',
  week: '周榜',
};

export const THEMES = ['default', 'winter', 'christmas', 'newyear'] as const;
export type ThemeName = (typeof THEMES)[number];
export const isThemeName = (value: string): value is ThemeName =>
  (THEMES as readonly string[]).includes(value);
export const THEME_LABELS: Record<ThemeName, string> = {
  default: '默认主题',
  winter: '冬季飘雪',
  christmas: '圣诞奇遇',
  newyear: '元旦新春',
};

export const ADMIN_PERMISSIONS = [
  'registration_review',
  'article_review',
  'subjournal_review',
  'comment_moderation',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];
export const isAdminPermission = (value: string): value is AdminPermission =>
  (ADMIN_PERMISSIONS as readonly string[]).includes(value);
export const ADMIN_PERMISSION_LABELS: Record<AdminPermission, string> = {
  registration_review: '注册审核',
  article_review: '文章审核',
  subjournal_review: '子刊申请审核',
  comment_moderation: '评论审核与删除',
};

export const ADMIN_ACTOR_ROLES = ['admin', 'limited_admin'] as const;
export type AdminActorRole = (typeof ADMIN_ACTOR_ROLES)[number];
export const ADMIN_ACTOR_ROLE_LABELS: Record<AdminActorRole, string> = {
  admin: '超级管理员',
  limited_admin: '有限管理员',
};

export const AUDIT_MODULES = [
  'registration',
  'article',
  'subjournal',
  'comment',
  'permission',
  'entry_notice',
] as const;
export type AuditModule = (typeof AUDIT_MODULES)[number];
export const isAuditModule = (value: string): value is AuditModule =>
  (AUDIT_MODULES as readonly string[]).includes(value);
export const AUDIT_MODULE_LABELS: Record<AuditModule, string> = {
  registration: '注册审核',
  article: '文章审核',
  subjournal: '子刊审核',
  comment: '评论管理',
  permission: '管理员权限',
  entry_notice: '入站必读公告',
};

export const AUDIT_ACTIONS = [
  'approve',
  'reject',
  'delete',
  'grant',
  'update',
  'revoke',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];
export const isAuditAction = (value: string): value is AuditAction =>
  (AUDIT_ACTIONS as readonly string[]).includes(value);
export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  approve: '通过',
  reject: '驳回',
  delete: '删除',
  grant: '授予权限',
  update: '调整权限',
  revoke: '收回权限',
};

export const MAX_PEN_NAMES = 3;
export const DEFAULT_SITE_NAME = '时代周三';
export const DEFAULT_SITE_INTRO =
  '时代周三是班级同学共同书写的刊物，每周三更新。在这里，你可以写下自己的观察与故事。';
export const DEFAULT_CONTACT_CONTENT =
  '这里是「时代周三」编辑部的联系入口。\n\n如需投稿、反馈或合作，请留意首页公告里的联系方式；也可以在站内给管理员留言。';

export interface PointRules {
  article: number;
  like: number;
  comment: number;
  view: number;
}

export const DEFAULT_POINT_RULES: PointRules = {
  article: 10,
  like: 1,
  comment: 2,
  view: 0.5,
};

export interface EntryNotice {
  enabled: boolean;
  title: string;
  content: string;
  version: number;
  updatedAt: string | null;
}

export const DEFAULT_ENTRY_NOTICE: EntryNotice = {
  enabled: false,
  title: '',
  content: '',
  version: 0,
  updatedAt: null,
};

export interface UpdateEntryNoticeRequest {
  enabled: boolean;
  title: string;
  content: string;
  bumpVersion?: boolean;
}

export interface AuthUser {
  id: string;
  username: string;
  nickname: string;
  email: string;
  contactInfo: string;
  showEmail: boolean;
  showContact: boolean;
  accountType: AccountType;
  role: UserRole;
  status: UserStatus;
  theme: ThemeName;
  adminPermissions: AdminPermission[];
}

export const hasAdminAccess = (user: {
  role: UserRole;
  adminPermissions: AdminPermission[];
}): boolean => user.role === 'admin' || user.adminPermissions.length > 0;

export interface RegisterRequest {
  username: string;
  nickname: string;
  password: string;
  inviteCode: string;
  accountType: AccountType;
  email?: string;
}

export interface ResubmitRequest {
  username: string;
  password: string;
  nickname: string;
  accountType: AccountType;
  email?: string;
}

export interface RegisterResponse {
  status: UserStatus;
  message: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface MeResponse {
  user: AuthUser;
}

export interface UpdateProfileRequest {
  nickname?: string;
  email?: string;
  contactInfo?: string;
  showEmail?: boolean;
  showContact?: boolean;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

export interface UpdateThemeRequest {
  theme: ThemeName;
}

export interface PenNameItem {
  id: string;
  userId: string;
  name: string;
  articleCount: number;
  createdAt: string;
}

export interface PenNameListResponse {
  items: PenNameItem[];
}

export interface PublicPenNameItem {
  id: string;
  name: string;
  userId: string;
  ownerNickname: string;
}

export interface PublicPenNameListResponse {
  items: PublicPenNameItem[];
}

export interface CreatePenNameRequest {
  name: string;
}

export interface UpdatePenNameRequest {
  name: string;
}

export interface DeletePenNameRequest {
  migrateToPenNameId?: string;
}

export interface SubjournalEditorItem {
  id: string;
  userId: string;
  penNameId: string | null;
  displayName: string;
}

export interface SubjournalSummary {
  id: string;
  name: string;
  tagline: string;
  coverUrl: string;
  themeColor: string;
  ownerId: string;
  ownerName: string;
  status: ContentStatus;
  isActive: boolean;
  rejectReason: string;
  editors: SubjournalEditorItem[];
  articleCount: number;
  reviewedByName: string;
  reviewedAt: string | null;
  createdAt: string;
}

export interface SubjournalListResponse {
  items: SubjournalSummary[];
}

export interface CreateSubjournalRequest {
  name: string;
  tagline: string;
  editorPenNameIds: string[];
}

export interface AdminUpdateSubjournalRequest {
  name?: string;
  tagline?: string;
  coverUrl?: string;
  isActive?: boolean;
}

export interface ReviewRequest {
  approve: boolean;
  rejectReason?: string;
}

export interface ArticleSummary {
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
  status: ContentStatus;
  rejectReason: string;
  reviewedByName: string;
  reviewedAt: string | null;
  publishedAt: string;
  approvedAt: string | null;
  readingMinutes: number;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  reprints?: JournalReprintStamp[];
}

export interface JournalReprintStamp {
  issueId: string;
  issueNo: number;
  title: string;
}

export interface ArticleDetail extends ArticleSummary {
  content: string;
  likedByMe: boolean;
}

export interface ArticleListResponse {
  items: ArticleSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ArticleListQuery {
  subjournalId?: string;
  penNameId?: string;
  page?: number;
  pageSize?: number;
}

export interface CreateArticleRequest {
  subjournalId: string;
  penNameId: string;
  title: string;
  category: string;
  content: string;
  coverUrl?: string;
}

export interface UpdateArticleRequest {
  subjournalId?: string;
  penNameId?: string;
  title?: string;
  category?: string;
  content?: string;
  coverUrl?: string;
}

export interface DeleteArticleResponse {
  id: string;
}

export interface ViewResponse {
  viewCount: number;
}

export interface LikeResponse {
  liked: boolean;
  likeCount: number;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  userId: string;
  authorName: string;
  content: string;
  /** 子评论指向所属的一级评论；一级评论为 null */
  parentId: string | null;
  createdAt: string;
}

export interface CommentListResponse {
  items: ArticleComment[];
  total: number;
}

export interface CreateCommentRequest {
  content: string;
  /** 回复某条评论时传入该评论 id */
  parentId?: string | null;
}

export interface DeleteCommentResponse {
  id: string;
}

export interface ProfilePenName {
  id: string;
  name: string;
  articles: ArticleSummary[];
}

export interface UserProfileResponse {
  id: string;
  nickname: string;
  email: string;
  contactInfo: string;
  showEmail: boolean;
  showContact: boolean;
  accountType: AccountType;
  createdAt: string;
  penNames: ProfilePenName[];
  editorships: SubjournalSummary[];
}

export interface LeaderboardItem {
  rank: number;
  penNameId: string;
  penName: string;
  userId: string;
  ownerNickname: string;
  articleCount: number;
  likeCount: number;
  commentCount: number;
  viewCount: number;
  points: number;
}

export interface LeaderboardResponse {
  range: LeaderboardRange;
  weekStart: string;
  items: LeaderboardItem[];
  rules: PointRules;
}

export interface ActivityAwardItem {
  id: string;
  activityId: string;
  userId: string;
  penNameId: string;
  penName: string;
  points: number;
  note: string;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  startAt: string;
  endAt: string;
  status: ActivityStatus;
  participationPoints: number;
  excellencePoints: number;
  createdAt: string;
  awards: ActivityAwardItem[];
  signupCount?: number;
  mySignup?: MyActivitySignup | null;
}

export type ActivityApplyRole = 'participant' | 'creator' | 'admin';

export const ACTIVITY_APPLY_ROLE_LABELS: Record<ActivityApplyRole, string> = {
  participant: '活动报名',
  creator: '申请创作者',
  admin: '申请管理员',
};

export interface MyActivitySignup {
  id: string;
  applyRole: ActivityApplyRole;
  note: string;
  createdAt: string;
}

export interface ActivitySignupItem {
  id: string;
  activityId: string;
  userId: string;
  username: string;
  nickname: string;
  userRole: string;
  userStatus: string;
  applyRole: ActivityApplyRole;
  note: string;
  createdAt: string;
}

export interface ActivitySignupListResponse {
  items: ActivitySignupItem[];
}

export interface CreateActivitySignupRequest {
  applyRole?: ActivityApplyRole;
  note?: string;
}

export interface ActivityListResponse {
  items: ActivityItem[];
}

export interface CreateActivityRequest {
  title: string;
  description: string;
  startAt: string;
  endAt: string;
  status: ActivityStatus;
  participationPoints: number;
  excellencePoints: number;
}

export interface UpdateActivityRequest {
  title?: string;
  description?: string;
  startAt?: string;
  endAt?: string;
  status?: ActivityStatus;
  participationPoints?: number;
  excellencePoints?: number;
}

export interface AwardActivityRequest {
  penNameId: string;
  points: number;
  note?: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAnnouncementItem {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: string;
}

export interface PublicBackgroundImageItem {
  id: string;
  fileName: string;
  url: string;
  sortOrder: number;
}

export interface BackgroundImageItem extends PublicBackgroundImageItem {
  filePath: string;
  bucketId: string;
  isActive: boolean;
  createdAt: string;
}

export interface BackgroundImageListResponse {
  items: BackgroundImageItem[];
}

export interface CreateBackgroundImageRequest {
  fileName: string;
  url: string;
  filePath?: string;
  bucketId?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface UpdateBackgroundImageRequest {
  isActive?: boolean;
  sortOrder?: number;
}

export interface ReorderBackgroundImagesRequest {
  items: Array<{ id: string; sortOrder: number }>;
}

export interface ResetBackgroundImagesResponse {
  removed: BackgroundImageItem[];
}

export interface PublicSettingsResponse {
  siteName: string;
  siteIntro: string;
  aboutContent: string;
  contactContent: string;
  pointRules: PointRules;
  entryNotice: EntryNotice;
  announcements: PublicAnnouncementItem[];
  backgroundImages: PublicBackgroundImageItem[];
}

export interface UpdateSettingsRequest {
  siteName?: string;
  siteIntro?: string;
  aboutContent?: string;
  contactContent?: string;
  pointRules?: PointRules;
}

export interface AnnouncementListResponse {
  items: AnnouncementItem[];
}

export interface CreateAnnouncementRequest {
  title: string;
  content: string;
  pinned?: boolean;
}

export interface UpdateAnnouncementRequest {
  title?: string;
  content?: string;
  pinned?: boolean;
  active?: boolean;
}

export interface AdminOverviewResponse {
  userTotal: number;
  pendingUsers: number;
  articleTotal: number;
  pendingArticles: number;
  subjournalTotal: number;
  pendingSubjournals: number;
  todayViews: number;
}

export interface AdminUserItem {
  id: string;
  username: string;
  nickname: string;
  email: string;
  accountType: AccountType;
  role: UserRole;
  status: UserStatus;
  rejectReason: string;
  articleCount: number;
  reviewedByName: string;
  reviewedAt: string | null;
  /** 注册时使用的邀请码，历史账号可能为空 */
  inviteCode: string;
  createdAt: string;
}

export interface AdminUserListResponse {
  items: AdminUserItem[];
  total: number;
}

export interface AdminRegistrationListResponse {
  items: AdminUserItem[];
  total: number;
}

export interface AdminPermissionGrant {
  userId: string;
  username: string;
  nickname: string;
  email: string;
  accountType: AccountType;
  role: UserRole;
  status: UserStatus;
  permissions: AdminPermission[];
  grantedById: string;
  grantedByName: string;
  grantedAt: string;
  updatedAt: string;
}

export interface AdminPermissionListResponse {
  items: AdminPermissionGrant[];
}

export interface UpdateAdminPermissionsRequest {
  permissions: AdminPermission[];
}

export interface UpdateAdminPermissionsResponse {
  userId: string;
  permissions: AdminPermission[];
}

export interface AdminAuditLogItem {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: AdminActorRole;
  module: AuditModule;
  action: AuditAction;
  targetType: string;
  targetId: string | null;
  targetTitle: string;
  reason: string;
  createdAt: string;
}

export interface AdminAuditLogQuery {
  module?: AuditModule;
  action?: AuditAction;
  page?: number;
  pageSize?: number;
}

export interface AdminAuditLogListResponse {
  items: AdminAuditLogItem[];
  total: number;
}

export interface AdminUserQuery {
  search?: string;
  status?: UserStatus;
  accountType?: AccountType;
  page?: number;
  pageSize?: number;
}

export interface UpdateUserStatusRequest {
  status: 'approved' | 'banned';
}

export interface ResetPasswordRequest {
  newPassword: string;
}

export interface LoginRecordItem {
  id: string;
  userId: string | null;
  username: string;
  ip: string;
  userAgent: string;
  success: boolean;
  reason: string;
  createdAt: string;
}

export interface LoginRecordListResponse {
  items: LoginRecordItem[];
  total: number;
}

export interface AdminCommentItem {
  id: string;
  articleId: string;
  articleTitle: string;
  userId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface AdminCommentListResponse {
  items: AdminCommentItem[];
  total: number;
}

export interface AdminCommentQuery {
  search?: string;
  articleId?: string;
  userId?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminArticleQuery {
  status?: ContentStatus;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface InviteCodeItem {
  id: string;
  code: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
  note: string;
  createdAt: string;
  expired: boolean;
}

export interface InviteCodeListResponse {
  items: InviteCodeItem[];
}

export interface CreateInviteCodeRequest {
  maxUses: number;
  expiresAt?: string | null;
  note?: string;
}

export interface UpdateInviteCodeRequest {
  active: boolean;
}

export interface AdminPenNameItem {
  id: string;
  userId: string;
  ownerNickname: string;
  name: string;
  articleCount: number;
}

export interface AdminPenNameListResponse {
  items: AdminPenNameItem[];
}

export interface AdminSettingsResponse {
  siteName: string;
  siteIntro: string;
  aboutContent: string;
  contactContent: string;
  pointRules: PointRules;
  entryNotice: EntryNotice;
}

/* ===== 投票模块 ===== */

export const POLL_STATUSES = ['ongoing', 'closed'] as const;
export type PollStatus = (typeof POLL_STATUSES)[number];
export const isPollStatus = (value: string): value is PollStatus =>
  (POLL_STATUSES as readonly string[]).includes(value);
export const POLL_STATUS_LABELS: Record<PollStatus, string> = {
  ongoing: '进行中',
  closed: '已结束',
};

export const POLL_REQUEST_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type PollRequestStatus = (typeof POLL_REQUEST_STATUSES)[number];
export const isPollRequestStatus = (
  value: string,
): value is PollRequestStatus =>
  (POLL_REQUEST_STATUSES as readonly string[]).includes(value);
export const POLL_REQUEST_STATUS_LABELS: Record<PollRequestStatus, string> = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已驳回',
};

export interface PollOptionItem {
  id: string;
  label: string;
  votes: number;
}

export interface PollItem {
  id: string;
  title: string;
  description: string;
  status: PollStatus;
  multiple: boolean;
  maxChoices: number;
  closesAt: string | null;
  createdByName: string;
  createdAt: string;
  options: PollOptionItem[];
  totalVotes: number;
  voterCount: number;
  myVotes: string[];
}

export interface PollListResponse {
  items: PollItem[];
}

export interface VotePollRequest {
  optionIds: string[];
}

export interface CreatePollRequest {
  title: string;
  description?: string;
  options: string[];
  multiple?: boolean;
  maxChoices?: number;
  closesAt?: string | null;
}

export interface UpdatePollRequest {
  status?: PollStatus;
  title?: string;
  description?: string;
  closesAt?: string | null;
}

export interface PollRequestItem {
  id: string;
  userId: string;
  applicantName: string;
  title: string;
  description: string;
  options: string[];
  multiple: boolean;
  status: PollRequestStatus;
  reviewNote: string;
  reviewedByName: string;
  pollId: string | null;
  createdAt: string;
}

export interface PollRequestListResponse {
  items: PollRequestItem[];
}

export interface ReviewPollRequestRequest {
  approve: boolean;
  note?: string;
}

/* ===== 《时代周三》总刊 ===== */

export type JournalIssueStatus = 'draft' | 'published';

export const JOURNAL_ISSUE_STATUS_LABELS: Record<JournalIssueStatus, string> = {
  draft: '草稿',
  published: '已发布',
};

export interface JournalIssueSummary {
  id: string;
  issueNo: number;
  title: string;
  description: string;
  pdfName: string | null;
  pdfUrl: string | null;
  pdfOriginalName: string;
  pdfSize: number;
  status: JournalIssueStatus;
  articleCount: number;
  publishedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalIssueArticleItem {
  id: string;
  title: string;
  excerpt: string;
  category: string;
  subjournalId: string;
  subjournalName: string;
  subjournalColor: string;
  penName: string;
  authorNickname: string;
  publishedAt: string;
}

export interface JournalIssueDetail extends JournalIssueSummary {
  articles: JournalIssueArticleItem[];
}

export interface JournalIssueListResponse {
  items: JournalIssueSummary[];
}

export interface JournalArticleOption extends JournalIssueArticleItem {
  status: ContentStatus;
}

export interface JournalArticleOptionResponse {
  items: JournalArticleOption[];
}

export interface SaveJournalIssueRequest {
  issueNo: number;
  title: string;
  description?: string;
  pdfName?: string | null;
  pdfOriginalName?: string;
  pdfSize?: number;
  status?: JournalIssueStatus;
  publishedAt?: string | null;
  articleIds: string[];
}

export interface JournalPdfUploadResult {
  pdfName: string;
  pdfUrl: string;
  pdfOriginalName: string;
  pdfSize: number;
}

/* ===== 虚拟用户与模拟互动（仅超级管理员可见） ===== */

export interface VirtualUserSettings {
  enabled: boolean;
  dailyRevisit: boolean;
  minViews: number;
  maxViews: number;
  minLikes: number;
  maxLikes: number;
}

export interface VirtualUserItem {
  id: string;
  nickname: string;
  username: string;
  views: number;
  likes: number;
  createdAt: string;
  lastActiveAt: string | null;
}

export interface VirtualUserOverviewResponse {
  settings: VirtualUserSettings;
  total: number;
  virtualViews: number;
  virtualLikes: number;
  plannedArticles: number;
  waitingArticles: number;
  lastRunAt: string | null;
  items: VirtualUserItem[];
}

export interface UpdateVirtualUserSettingsRequest {
  enabled?: boolean;
  dailyRevisit?: boolean;
}

export interface GenerateVirtualUsersResponse {
  created: number;
  total: number;
}

export interface RunVirtualSimulationResponse {
  seededArticles: number;
  addedViews: number;
  addedLikes: number;
  ranAt: string;
}

export interface BoostAllArticlesResponse {
  boostedArticles: number;
  addedViews: number;
  addedLikes: number;
  ranAt: string;
}

/* ===== 网站访问日志（仅超级管理员可见） ===== */

export interface SiteAccessLogItem {
  id: string;
  ip: string;
  userId: string | null;
  username: string | null;
  nickname: string | null;
  path: string;
  userAgent: string;
  createdAt: string;
}

export interface SiteAccessLogQuery {
  page?: number;
  pageSize?: number;
  ip?: string;
  userId?: string;
}

export interface SiteAccessLogListResponse {
  items: SiteAccessLogItem[];
  total: number;
}

export interface ArticleLikeLogItem {
  id: string;
  userId: string;
  username: string | null;
  nickname: string | null;
  articleId: string;
  articleTitle: string;
  createdAt: string;
}

export interface ArticleLikeLogQuery {
  page?: number;
  pageSize?: number;
}

export interface ArticleLikeLogListResponse {
  items: ArticleLikeLogItem[];
  total: number;
}

export type NotificationType = 'like' | 'comment' | 'official' | 'direct';

export const NOTIFICATION_TYPES: NotificationType[] = [
  'like',
  'comment',
  'official',
  'direct',
];

export interface UserNotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  content: string;
  articleId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  items: UserNotificationItem[];
  total: number;
  page: number;
  pageSize: number;
  unreadCount: number;
}

export interface UnreadNotificationCountResponse {
  count: number;
}

export interface MarkNotificationsReadRequest {
  ids: string[];
}

export interface AdminSendNotificationRequest {
  broadcast?: boolean;
  recipientId?: string;
  username?: string;
  title: string;
  content: string;
}

export interface AdminSendNotificationResponse {
  sent: number;
}

export interface AdminNotificationRecipient {
  id: string;
  username: string;
  nickname: string;
  accountType: string;
}

export interface AdminRecentPushItem {
  type: NotificationType;
  title: string;
  content: string;
  recipientCount: number;
  sentAt: string;
}

export interface AdminRecentPushListResponse {
  items: AdminRecentPushItem[];
}
