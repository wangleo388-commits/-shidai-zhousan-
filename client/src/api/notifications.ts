import type {
  AdminNotificationRecipient,
  AdminRecentPushListResponse,
  AdminSendNotificationRequest,
  AdminSendNotificationResponse,
  NotificationListResponse,
  NotificationType,
  UnreadNotificationCountResponse,
} from '@shared/api.interface';
import { request } from './http';

export function listNotifications(params: {
  type?: NotificationType;
  unreadOnly?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<NotificationListResponse> {
  return request<NotificationListResponse>({
    url: '/api/notifications',
    method: 'GET',
    params: {
      type: params.type,
      unread: params.unreadOnly ? 'true' : undefined,
      page: params.page,
      pageSize: params.pageSize,
    },
  });
}

export function getUnreadCount(): Promise<UnreadNotificationCountResponse> {
  return request<UnreadNotificationCountResponse>({
    url: '/api/notifications/unread-count',
    method: 'GET',
  });
}

export function markRead(ids: string[]): Promise<{ updated: number }> {
  return request<{ updated: number }>({
    url: '/api/notifications/read',
    method: 'POST',
    data: { ids },
  });
}

export function markAllRead(): Promise<{ updated: number }> {
  return request<{ updated: number }>({
    url: '/api/notifications/read-all',
    method: 'POST',
  });
}

export function adminListRecipients(
  search: string,
): Promise<{ items: AdminNotificationRecipient[] }> {
  return request<{ items: AdminNotificationRecipient[] }>({
    url: '/api/admin/notifications/recipients',
    method: 'GET',
    params: { search: search || undefined },
  });
}

export function adminRecentPushes(): Promise<AdminRecentPushListResponse> {
  return request<AdminRecentPushListResponse>({
    url: '/api/admin/notifications/recent',
    method: 'GET',
  });
}

export function adminSendNotification(
  body: AdminSendNotificationRequest,
): Promise<AdminSendNotificationResponse> {
  return request<AdminSendNotificationResponse>({
    url: '/api/admin/notifications/send',
    method: 'POST',
    data: body,
  });
}
