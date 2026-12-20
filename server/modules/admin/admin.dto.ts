import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ACCOUNT_TYPES,
  ACTIVITY_STATUSES,
  ADMIN_PERMISSIONS,
  AUDIT_ACTIONS,
  AUDIT_MODULES,
  CONTENT_STATUSES,
  USER_STATUSES,
  type AdminArticleQuery,
  type AdminAuditLogQuery,
  type AdminCommentQuery,
  type AdminUserQuery,
  type AwardActivityRequest,
  type CreateActivityRequest,
  type CreateAnnouncementRequest,
  type CreateBackgroundImageRequest,
  type ReorderBackgroundImagesRequest,
  type UpdateBackgroundImageRequest,
  type CreateInviteCodeRequest,
  type ResetPasswordRequest,
  type ReviewRequest,
  type UpdateActivityRequest,
  type UpdateAdminPermissionsRequest,
  type UpdateAnnouncementRequest,
  type UpdateInviteCodeRequest,
  type UpdateEntryNoticeRequest,
  type UpdateSettingsRequest,
  type UpdateUserStatusRequest,
} from '@shared/api.interface';

const emptyToUndefined = ({
  obj,
  key,
  value,
}: {
  obj: Record<string, unknown>;
  key: string;
  value: unknown;
}): unknown => (obj[key] === '' ? undefined : value);

export class AdminUserQueryDto implements AdminUserQuery {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '搜索关键词格式不正确' })
  @MaxLength(50, { message: '搜索关键词最多 50 个字符' })
  search?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '状态格式不正确' })
  @IsIn(USER_STATUSES, { message: '状态不正确' })
  status?: 'pending' | 'approved' | 'rejected' | 'banned';

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '账户类型格式不正确' })
  @IsIn(ACCOUNT_TYPES, { message: '账户类型不正确' })
  accountType?: 'browse' | 'creator';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码格式不正确' })
  @Min(1, { message: '页码需大于 0' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量格式不正确' })
  @Min(1, { message: '每页数量需大于 0' })
  @Max(50, { message: '每页最多 50 条' })
  pageSize?: number;
}

export class AdminArticleQueryDto implements AdminArticleQuery {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '状态格式不正确' })
  @IsIn(CONTENT_STATUSES, { message: '状态不正确' })
  status?: 'pending' | 'approved' | 'rejected';

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '搜索关键词格式不正确' })
  @MaxLength(50, { message: '搜索关键词最多 50 个字符' })
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码格式不正确' })
  @Min(1, { message: '页码需大于 0' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量格式不正确' })
  @Min(1, { message: '每页数量需大于 0' })
  @Max(50, { message: '每页最多 50 条' })
  pageSize?: number;
}

export class AdminCommentQueryDto implements AdminCommentQuery {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '搜索关键词格式不正确' })
  @MaxLength(50, { message: '搜索关键词最多 50 个字符' })
  search?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('all', { message: '文章参数不正确' })
  articleId?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsUUID('all', { message: '用户参数不正确' })
  userId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码格式不正确' })
  @Min(1, { message: '页码需大于 0' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量格式不正确' })
  @Min(1, { message: '每页数量需大于 0' })
  @Max(50, { message: '每页最多 50 条' })
  pageSize?: number;
}

export class AdminListQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码格式不正确' })
  @Min(1, { message: '页码需大于 0' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量格式不正确' })
  @Min(1, { message: '每页数量需大于 0' })
  @Max(50, { message: '每页最多 50 条' })
  pageSize?: number;
}

export class ReviewDto implements ReviewRequest {
  @IsBoolean({ message: '审核结果格式不正确' })
  approve!: boolean;

  @IsOptional()
  @IsString({ message: '驳回理由格式不正确' })
  @MaxLength(200, { message: '驳回理由最多 200 个字符' })
  rejectReason?: string;
}

export class UpdateUserStatusDto implements UpdateUserStatusRequest {
  @IsString({ message: '状态格式不正确' })
  @IsIn(['approved', 'banned'], { message: '状态不正确' })
  status!: 'approved' | 'banned';
}

export class ResetPasswordDto implements ResetPasswordRequest {
  @IsString({ message: '新密码格式不正确' })
  @Length(6, 32, { message: '新密码需为 6-32 位' })
  newPassword!: string;
}

export class CreateInviteCodeDto implements CreateInviteCodeRequest {
  @Type(() => Number)
  @IsInt({ message: '可用次数需为整数' })
  @Min(1, { message: '可用次数至少为 1' })
  @Max(1000, { message: '可用次数最多为 1000' })
  maxUses!: number;

  @IsOptional()
  @IsISO8601({}, { message: '有效期格式不正确' })
  expiresAt?: string | null;

  @IsOptional()
  @IsString({ message: '备注格式不正确' })
  @MaxLength(100, { message: '备注最多 100 个字符' })
  note?: string;
}

export class UpdateInviteCodeDto implements UpdateInviteCodeRequest {
  @IsBoolean({ message: '启用状态格式不正确' })
  active!: boolean;
}

export class CreateAnnouncementDto implements CreateAnnouncementRequest {
  @IsString({ message: '公告标题格式不正确' })
  @Length(1, 80, { message: '公告标题需为 1-80 个字符' })
  title!: string;

  @IsString({ message: '公告内容格式不正确' })
  @Length(1, 2000, { message: '公告内容需为 1-2000 个字符' })
  content!: string;

  @IsOptional()
  @IsBoolean({ message: '置顶格式不正确' })
  pinned?: boolean;
}

export class UpdateAnnouncementDto implements UpdateAnnouncementRequest {
  @IsOptional()
  @IsString({ message: '公告标题格式不正确' })
  @Length(1, 80, { message: '公告标题需为 1-80 个字符' })
  title?: string;

  @IsOptional()
  @IsString({ message: '公告内容格式不正确' })
  @Length(1, 2000, { message: '公告内容需为 1-2000 个字符' })
  content?: string;

  @IsOptional()
  @IsBoolean({ message: '置顶格式不正确' })
  pinned?: boolean;

  @IsOptional()
  @IsBoolean({ message: '上线状态格式不正确' })
  active?: boolean;
}

export class CreateActivityDto implements CreateActivityRequest {
  @IsString({ message: '活动标题格式不正确' })
  @Length(1, 80, { message: '活动标题需为 1-80 个字符' })
  title!: string;

  @IsString({ message: '活动说明格式不正确' })
  @Length(0, 2000, { message: '活动说明最多 2000 个字符' })
  description!: string;

  @IsISO8601({}, { message: '开始时间格式不正确' })
  startAt!: string;

  @IsISO8601({}, { message: '结束时间格式不正确' })
  endAt!: string;

  @IsString({ message: '活动状态格式不正确' })
  @IsIn(ACTIVITY_STATUSES, { message: '活动状态不正确' })
  status!: 'ongoing' | 'ended';

  @Type(() => Number)
  @IsInt({ message: '参与积分需为整数' })
  @Min(0, { message: '参与积分不能小于 0' })
  @Max(1000, { message: '参与积分最多 1000' })
  participationPoints!: number;

  @Type(() => Number)
  @IsInt({ message: '优秀积分需为整数' })
  @Min(0, { message: '优秀积分不能小于 0' })
  @Max(1000, { message: '优秀积分最多 1000' })
  excellencePoints!: number;
}

export class UpdateActivityDto implements UpdateActivityRequest {
  @IsOptional()
  @IsString({ message: '活动标题格式不正确' })
  @Length(1, 80, { message: '活动标题需为 1-80 个字符' })
  title?: string;

  @IsOptional()
  @IsString({ message: '活动说明格式不正确' })
  @Length(0, 2000, { message: '活动说明最多 2000 个字符' })
  description?: string;

  @IsOptional()
  @IsISO8601({}, { message: '开始时间格式不正确' })
  startAt?: string;

  @IsOptional()
  @IsISO8601({}, { message: '结束时间格式不正确' })
  endAt?: string;

  @IsOptional()
  @IsString({ message: '活动状态格式不正确' })
  @IsIn(ACTIVITY_STATUSES, { message: '活动状态不正确' })
  status?: 'ongoing' | 'ended';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '参与积分需为整数' })
  @Min(0, { message: '参与积分不能小于 0' })
  @Max(1000, { message: '参与积分最多 1000' })
  participationPoints?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '优秀积分需为整数' })
  @Min(0, { message: '优秀积分不能小于 0' })
  @Max(1000, { message: '优秀积分最多 1000' })
  excellencePoints?: number;
}

export class AwardActivityDto implements AwardActivityRequest {
  @IsUUID('all', { message: '笔名参数不正确' })
  penNameId!: string;

  @Type(() => Number)
  @IsInt({ message: '积分需为整数' })
  @Min(1, { message: '积分至少为 1' })
  @Max(1000, { message: '积分最多 1000' })
  points!: number;

  @IsOptional()
  @IsString({ message: '备注格式不正确' })
  @MaxLength(100, { message: '备注最多 100 个字符' })
  note?: string;
}

export class UpdateSettingsDto implements UpdateSettingsRequest {
  @IsOptional()
  @IsString({ message: '站点名称格式不正确' })
  siteName?: string;

  @IsOptional()
  @IsString({ message: '网站介绍格式不正确' })
  siteIntro?: string;

  @IsOptional()
  @IsString({ message: '关于内容格式不正确' })
  aboutContent?: string;

  @IsOptional()
  @IsString({ message: '联系文本格式不正确' })
  @MaxLength(2000, { message: '联系文本最多 2000 个字符' })
  contactContent?: string;

  @IsOptional()
  @IsObject({ message: '积分规则格式不正确' })
  pointRules?: { article: number; like: number; comment: number; view: number };
}

export class UpdateEntryNoticeDto implements UpdateEntryNoticeRequest {
  @IsBoolean({ message: '启用状态格式不正确' })
  enabled!: boolean;

  @IsString({ message: '公告标题格式不正确' })
  @MaxLength(80, { message: '公告标题最多 80 个字符' })
  title!: string;

  @IsString({ message: '公告正文格式不正确' })
  @MaxLength(4000, { message: '公告正文最多 4000 个字符' })
  content!: string;

  @IsOptional()
  @IsBoolean({ message: '版本号递增选项格式不正确' })
  bumpVersion?: boolean;
}

export class CreateBackgroundImageDto implements CreateBackgroundImageRequest {
  @IsString({ message: '图片文件名格式不正确' })
  @Length(1, 200, { message: '图片文件名需为 1-200 个字符' })
  fileName!: string;

  @IsString({ message: '图片地址格式不正确' })
  @Length(1, 2000, { message: '图片地址不能为空' })
  url!: string;

  @IsOptional()
  @IsString({ message: '文件路径格式不正确' })
  @MaxLength(1000, { message: '文件路径过长' })
  filePath?: string;

  @IsOptional()
  @IsString({ message: '存储桶格式不正确' })
  @MaxLength(128, { message: '存储桶标识过长' })
  bucketId?: string;

  @IsOptional()
  @IsString({ message: '图片类型格式不正确' })
  @MaxLength(64, { message: '图片类型过长' })
  mimeType?: string;

  @IsOptional()
  @IsInt({ message: '图片大小格式不正确' })
  @Min(0, { message: '图片大小不能为负数' })
  @Max(20 * 1024 * 1024, { message: '图片大小超出限制' })
  sizeBytes?: number;
}

export class UpdateBackgroundImageDto implements UpdateBackgroundImageRequest {
  @IsOptional()
  @IsBoolean({ message: '启用状态格式不正确' })
  isActive?: boolean;

  @IsOptional()
  @IsInt({ message: '排序值格式不正确' })
  @Min(0, { message: '排序值不能小于 0' })
  @Max(10000, { message: '排序值过大' })
  sortOrder?: number;
}

export class BackgroundImageOrderItemDto {
  @IsUUID('all', { message: '背景图参数不正确' })
  id!: string;

  @IsInt({ message: '排序值格式不正确' })
  @Min(0, { message: '排序值不能小于 0' })
  @Max(10000, { message: '排序值过大' })
  sortOrder!: number;
}

export class ReorderBackgroundImagesDto
  implements ReorderBackgroundImagesRequest
{
  @IsArray({ message: '排序列表格式不正确' })
  @ArrayMaxSize(50, { message: '排序列表最多 50 项' })
  @ValidateNested({ each: true })
  @Type(() => BackgroundImageOrderItemDto)
  items!: BackgroundImageOrderItemDto[];
}

export class UpdateAdminPermissionsDto implements UpdateAdminPermissionsRequest {
  @IsArray({ message: '权限列表格式不正确' })
  @ArrayMaxSize(ADMIN_PERMISSIONS.length, { message: '权限数量超出范围' })
  @IsIn(ADMIN_PERMISSIONS, { each: true, message: '权限类型不正确' })
  permissions!: (
    | 'registration_review'
    | 'article_review'
    | 'subjournal_review'
    | 'comment_moderation'
  )[];
}

export class AdminAuditLogQueryDto implements AdminAuditLogQuery {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '模块格式不正确' })
  @IsIn(AUDIT_MODULES, { message: '模块不正确' })
  module?: 'registration' | 'article' | 'subjournal' | 'comment' | 'permission';

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: '操作类型格式不正确' })
  @IsIn(AUDIT_ACTIONS, { message: '操作类型不正确' })
  action?: 'approve' | 'reject' | 'delete' | 'grant' | 'update' | 'revoke';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码格式不正确' })
  @Min(1, { message: '页码需大于 0' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量格式不正确' })
  @Min(1, { message: '每页数量需大于 0' })
  @Max(50, { message: '每页最多 50 条' })
  pageSize?: number;
}
