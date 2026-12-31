import type {
  ArticleLikeLogListResponse,
  ArticleLikeLogQuery,
  SiteAccessLogListResponse,
  SiteAccessLogQuery,
} from '@shared/api.interface';
import { request } from './http';

export function recordVisit(path: string): Promise<{ ok: true }> {
  return request<{ ok: true }>({
    url: '/api/access-log/visit',
    method: 'POST',
    data: { path },
  });
}

export function adminListAccessLog(
  params: SiteAccessLogQuery = {},
): Promise<SiteAccessLogListResponse> {
  return request<SiteAccessLogListResponse>({
    url: '/api/admin/access-log',
    method: 'GET',
    params,
  });
}

export function adminListArticleLikes(
  params: ArticleLikeLogQuery = {},
): Promise<ArticleLikeLogListResponse> {
  return request<ArticleLikeLogListResponse>({
    url: '/api/admin/access-log/likes',
    method: 'GET',
    params,
  });
}
