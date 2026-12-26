import type {
  ActivityAwardItem,
  ActivityItem,
  ActivityListResponse,
  ActivitySignupListResponse,
  AdminArticleQuery,
  AdminAuditLogListResponse,
  AdminAuditLogQuery,
  AdminCommentListResponse,
  AdminCommentQuery,
  AdminOverviewResponse,
  AdminPenNameListResponse,
  AdminPermissionListResponse,
  AdminRegistrationListResponse,
  AdminSettingsResponse,
  AdminUpdateSubjournalRequest,
  AdminUserListResponse,
  AdminUserQuery,
  AnnouncementItem,
  AnnouncementListResponse,
  ArticleListResponse,
  ArticleSummary,
  AwardActivityRequest,
  BackgroundImageItem,
  BackgroundImageListResponse,
  CreateActivityRequest,
  CreateAnnouncementRequest,
  CreateBackgroundImageRequest,
  CreateInviteCodeRequest,
  EntryNotice,
  InviteCodeItem,
  InviteCodeListResponse,
  LoginRecordListResponse,
  ResetBackgroundImagesResponse,
  ResetPasswordRequest,
  ReviewRequest,
  ReorderBackgroundImagesRequest,
  SubjournalListResponse,
  SubjournalSummary,
  UpdateActivityRequest,
  UpdateAdminPermissionsRequest,
  UpdateAdminPermissionsResponse,
  UpdateAnnouncementRequest,
  UpdateBackgroundImageRequest,
  UpdateInviteCodeRequest,
  UpdateEntryNoticeRequest,
  UpdateSettingsRequest,
  UpdateUserStatusRequest,
  UserStatus,
} from '@shared/api.interface';
import { request } from './http';

export function getOverview(): Promise<AdminOverviewResponse> {
  return request<AdminOverviewResponse>({
    url: '/api/admin/overview',
    method: 'GET',
  });
}

export function listUsers(
  params: AdminUserQuery = {},
): Promise<AdminUserListResponse> {
  return request<AdminUserListResponse>({
    url: '/api/admin/users',
    method: 'GET',
    params,
  });
}

export function listRegistrations(
  params: AdminUserQuery = {},
): Promise<AdminRegistrationListResponse> {
  return request<AdminRegistrationListResponse>({
    url: '/api/admin/registrations',
    method: 'GET',
    params,
  });
}

export function listPermissions(): Promise<AdminPermissionListResponse> {
  return request<AdminPermissionListResponse>({
    url: '/api/admin/permissions',
    method: 'GET',
  });
}

export function updatePermissions(
  userId: string,
  body: UpdateAdminPermissionsRequest,
): Promise<UpdateAdminPermissionsResponse> {
  return request<UpdateAdminPermissionsResponse>({
    url: `/api/admin/permissions/${userId}`,
    method: 'PUT',
    data: body,
  });
}

export function revokePermissions(
  userId: string,
): Promise<UpdateAdminPermissionsResponse> {
  return request<UpdateAdminPermissionsResponse>({
    url: `/api/admin/permissions/${userId}`,
    method: 'DELETE',
  });
}

export function listAuditLogs(
  params: AdminAuditLogQuery = {},
): Promise<AdminAuditLogListResponse> {
  return request<AdminAuditLogListResponse>({
    url: '/api/admin/audit-logs',
    method: 'GET',
    params,
  });
}

export function reviewUser(
  id: string,
  body: ReviewRequest,
): Promise<{ id: string; status: UserStatus; rejectReason: string }> {
  return request<{ id: string; status: UserStatus; rejectReason: string }>({
    url: `/api/admin/users/${id}/review`,
    method: 'PATCH',
    data: body,
  });
}

export function updateUserStatus(
  id: string,
  body: UpdateUserStatusRequest,
): Promise<{ id: string; status: UserStatus }> {
  return request<{ id: string; status: UserStatus }>({
    url: `/api/admin/users/${id}/status`,
    method: 'PATCH',
    data: body,
  });
}

export function resetUserPassword(
  id: string,
  body: ResetPasswordRequest,
): Promise<{ id: string; ok: boolean }> {
  return request<{ id: string; ok: boolean }>({
    url: `/api/admin/users/${id}/reset-password`,
    method: 'POST',
    data: body,
  });
}

export function listLoginRecords(
  id: string,
  params: { page?: number; pageSize?: number } = {},
): Promise<LoginRecordListResponse> {
  return request<LoginRecordListResponse>({
    url: `/api/admin/users/${id}/login-records`,
    method: 'GET',
    params,
  });
}

export function listAdminPenNames(): Promise<AdminPenNameListResponse> {
  return request<AdminPenNameListResponse>({
    url: '/api/admin/pen-names',
    method: 'GET',
  });
}

export function listArticles(
  params: AdminArticleQuery = {},
): Promise<ArticleListResponse> {
  return request<ArticleListResponse>({
    url: '/api/admin/articles',
    method: 'GET',
    params,
  });
}

export function reviewArticle(
  id: string,
  body: ReviewRequest,
): Promise<ArticleSummary> {
  return request<ArticleSummary>({
    url: `/api/admin/articles/${id}/review`,
    method: 'PATCH',
    data: body,
  });
}

export function listSubjournals(
  status?: string,
): Promise<SubjournalListResponse> {
  return request<SubjournalListResponse>({
    url: '/api/admin/subjournals',
    method: 'GET',
    params: status ? { status } : {},
  });
}

export function reviewSubjournal(
  id: string,
  body: ReviewRequest,
): Promise<SubjournalSummary> {
  return request<SubjournalSummary>({
    url: `/api/admin/subjournals/${id}/review`,
    method: 'PATCH',
    data: body,
  });
}

export function updateSubjournal(
  id: string,
  body: AdminUpdateSubjournalRequest,
): Promise<SubjournalSummary> {
  return request<SubjournalSummary>({
    url: `/api/admin/subjournals/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function deleteSubjournal(id: string): Promise<{ id: string }> {
  return request<{ id: string }>({
    url: `/api/admin/subjournals/${id}`,
    method: 'DELETE',
  });
}

export function listComments(
  params: AdminCommentQuery = {},
): Promise<AdminCommentListResponse> {
  return request<AdminCommentListResponse>({
    url: '/api/admin/comments',
    method: 'GET',
    params,
  });
}

export function deleteComment(id: string): Promise<{ id: string }> {
  return request<{ id: string }>({
    url: `/api/admin/comments/${id}`,
    method: 'DELETE',
  });
}

export function listInviteCodes(): Promise<InviteCodeListResponse> {
  return request<InviteCodeListResponse>({
    url: '/api/admin/invite-codes',
    method: 'GET',
  });
}

export function createInviteCode(
  body: CreateInviteCodeRequest,
): Promise<InviteCodeItem> {
  return request<InviteCodeItem>({
    url: '/api/admin/invite-codes',
    method: 'POST',
    data: body,
  });
}

export function updateInviteCode(
  id: string,
  body: UpdateInviteCodeRequest,
): Promise<InviteCodeItem> {
  return request<InviteCodeItem>({
    url: `/api/admin/invite-codes/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function listAnnouncements(): Promise<AnnouncementListResponse> {
  return request<AnnouncementListResponse>({
    url: '/api/admin/announcements',
    method: 'GET',
  });
}

export function createAnnouncement(
  body: CreateAnnouncementRequest,
): Promise<AnnouncementItem> {
  return request<AnnouncementItem>({
    url: '/api/admin/announcements',
    method: 'POST',
    data: body,
  });
}

export function updateAnnouncement(
  id: string,
  body: UpdateAnnouncementRequest,
): Promise<AnnouncementItem> {
  return request<AnnouncementItem>({
    url: `/api/admin/announcements/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function deleteAnnouncement(id: string): Promise<{ id: string }> {
  return request<{ id: string }>({
    url: `/api/admin/announcements/${id}`,
    method: 'DELETE',
  });
}

export function listActivities(): Promise<ActivityListResponse> {
  return request<ActivityListResponse>({
    url: '/api/admin/activities',
    method: 'GET',
  });
}

export function createActivity(
  body: CreateActivityRequest,
): Promise<ActivityItem> {
  return request<ActivityItem>({
    url: '/api/admin/activities',
    method: 'POST',
    data: body,
  });
}

export function updateActivity(
  id: string,
  body: UpdateActivityRequest,
): Promise<ActivityItem> {
  return request<ActivityItem>({
    url: `/api/admin/activities/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function deleteActivity(id: string): Promise<{ id: string }> {
  return request<{ id: string }>({
    url: `/api/admin/activities/${id}`,
    method: 'DELETE',
  });
}

export function awardActivity(
  activityId: string,
  body: AwardActivityRequest,
): Promise<ActivityAwardItem> {
  return request<ActivityAwardItem>({
    url: `/api/admin/activities/${activityId}/awards`,
    method: 'POST',
    data: body,
  });
}

export function deleteActivityAward(id: string): Promise<{ id: string }> {
  return request<{ id: string }>({
    url: `/api/admin/activity-awards/${id}`,
    method: 'DELETE',
  });
}

export function listActivitySignups(
  activityId: string,
): Promise<ActivitySignupListResponse> {
  return request<ActivitySignupListResponse>({
    url: `/api/admin/activities/${activityId}/signups`,
    method: 'GET',
  });
}

export function deleteActivitySignup(id: string): Promise<{ ok: true }> {
  return request<{ ok: true }>({
    url: `/api/admin/activity-signups/${id}`,
    method: 'DELETE',
  });
}

export function getSettings(): Promise<AdminSettingsResponse> {
  return request<AdminSettingsResponse>({
    url: '/api/admin/settings',
    method: 'GET',
  });
}

export function updateSettings(
  body: UpdateSettingsRequest,
): Promise<AdminSettingsResponse> {
  return request<AdminSettingsResponse>({
    url: '/api/admin/settings',
    method: 'PUT',
    data: body,
  });
}

export function updateEntryNotice(
  body: UpdateEntryNoticeRequest,
): Promise<EntryNotice> {
  return request<EntryNotice>({
    url: '/api/admin/entry-notice',
    method: 'PUT',
    data: body,
  });
}

export function listBackgroundImages(): Promise<BackgroundImageListResponse> {
  return request<BackgroundImageListResponse>({
    url: '/api/admin/background-images',
    method: 'GET',
  });
}

export function createBackgroundImage(
  body: CreateBackgroundImageRequest,
): Promise<BackgroundImageItem> {
  return request<BackgroundImageItem>({
    url: '/api/admin/background-images',
    method: 'POST',
    data: body,
  });
}

export function updateBackgroundImage(
  id: string,
  body: UpdateBackgroundImageRequest,
): Promise<BackgroundImageItem> {
  return request<BackgroundImageItem>({
    url: `/api/admin/background-images/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function reorderBackgroundImages(
  body: ReorderBackgroundImagesRequest,
): Promise<BackgroundImageListResponse> {
  return request<BackgroundImageListResponse>({
    url: '/api/admin/background-images/reorder',
    method: 'PUT',
    data: body,
  });
}

export function deleteBackgroundImage(
  id: string,
): Promise<BackgroundImageItem> {
  return request<BackgroundImageItem>({
    url: `/api/admin/background-images/${id}`,
    method: 'DELETE',
  });
}

export function resetBackgroundImages(): Promise<ResetBackgroundImagesResponse> {
  return request<ResetBackgroundImagesResponse>({
    url: '/api/admin/background-images/reset',
    method: 'POST',
  });
}

/* ===== 投票管理 ===== */
import type {
  CreatePollRequest,
  PollItem,
  PollListResponse,
  PollRequestItem,
  UpdatePollRequest,
} from '@shared/api.interface';

export function listPolls(): Promise<PollListResponse> {
  return request<PollListResponse>({ url: '/api/admin/polls', method: 'GET' });
}

export function createPoll(data: CreatePollRequest): Promise<PollItem> {
  return request<PollItem>({ url: '/api/admin/polls', method: 'POST', data });
}

export function updatePoll(
  id: string,
  data: UpdatePollRequest,
): Promise<PollItem> {
  return request<PollItem>({
    url: `/api/admin/polls/${id}`,
    method: 'PATCH',
    data,
  });
}

export function deletePoll(id: string): Promise<{ id: string }> {
  return request<{ id: string }>({
    url: `/api/admin/polls/${id}`,
    method: 'DELETE',
  });
}

export function listPollRequests(): Promise<{ items: PollRequestItem[] }> {
  return request<{ items: PollRequestItem[] }>({
    url: '/api/admin/polls/requests',
    method: 'GET',
  });
}

export function reviewPollRequest(
  id: string,
  data: { approve: boolean; note?: string },
): Promise<{ request: PollRequestItem; pollId: string | null }> {
  return request<{ request: PollRequestItem; pollId: string | null }>({
    url: `/api/admin/polls/requests/${id}/review`,
    method: 'POST',
    data,
  });
}
