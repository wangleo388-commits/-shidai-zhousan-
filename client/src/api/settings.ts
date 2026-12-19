import type { PublicSettingsResponse } from '@shared/api.interface';
import { request } from './http';

export function getPublicSettings(): Promise<PublicSettingsResponse> {
  return request<PublicSettingsResponse>({
    url: '/api/settings/public',
    method: 'GET',
  });
}
