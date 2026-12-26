import type {
  ActivityListResponse,
  CreateActivitySignupRequest,
  MyActivitySignup,
} from '@shared/api.interface';
import { request } from './http';

export function listActivities(): Promise<ActivityListResponse> {
  return request<ActivityListResponse>({
    url: '/api/activities',
    method: 'GET',
  });
}

export function signupActivity(
  activityId: string,
  body: CreateActivitySignupRequest,
): Promise<MyActivitySignup> {
  return request<MyActivitySignup>({
    url: `/api/activities/${activityId}/signups`,
    method: 'POST',
    data: body,
  });
}

export function cancelActivitySignup(
  activityId: string,
): Promise<{ ok: true }> {
  return request<{ ok: true }>({
    url: `/api/activities/${activityId}/signups/mine`,
    method: 'DELETE',
  });
}
