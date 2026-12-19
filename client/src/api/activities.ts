import type { ActivityListResponse } from '@shared/api.interface';
import { request } from './http';

export function listActivities(): Promise<ActivityListResponse> {
  return request<ActivityListResponse>({
    url: '/api/activities',
    method: 'GET',
  });
}
