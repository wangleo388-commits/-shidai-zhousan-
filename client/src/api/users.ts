import type { UserProfileResponse } from '@shared/api.interface';
import { request } from './http';

export function getUserProfile(id: string): Promise<UserProfileResponse> {
  return request<UserProfileResponse>({
    url: `/api/users/${id}/profile`,
    method: 'GET',
  });
}
