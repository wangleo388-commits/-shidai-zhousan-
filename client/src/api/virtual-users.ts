import type {
  BoostAllArticlesResponse,
  GenerateVirtualUsersResponse,
  RunVirtualSimulationResponse,
  UpdateVirtualUserSettingsRequest,
  VirtualUserOverviewResponse,
  VirtualUserSettings,
} from '@shared/api.interface';
import { request } from './http';

export function adminGetVirtualUsers(): Promise<VirtualUserOverviewResponse> {
  return request<VirtualUserOverviewResponse>({
    url: '/api/admin/virtual-users',
    method: 'GET',
  });
}

export function adminGenerateVirtualUsers(): Promise<GenerateVirtualUsersResponse> {
  return request<GenerateVirtualUsersResponse>({
    url: '/api/admin/virtual-users/generate',
    method: 'POST',
  });
}

export function adminUpdateVirtualUsersSettings(
  body: UpdateVirtualUserSettingsRequest,
): Promise<VirtualUserSettings> {
  return request<VirtualUserSettings>({
    url: '/api/admin/virtual-users/settings',
    method: 'PATCH',
    data: body,
  });
}

export function adminRunVirtualSimulation(): Promise<RunVirtualSimulationResponse> {
  return request<RunVirtualSimulationResponse>({
    url: '/api/admin/virtual-users/run',
    method: 'POST',
  });
}

export function adminBoostAllArticles(): Promise<BoostAllArticlesResponse> {
  return request<BoostAllArticlesResponse>({
    url: '/api/admin/virtual-users/boost',
    method: 'POST',
  });
}

export function adminClearVirtualData(): Promise<{ ok: true }> {
  return request<{ ok: true }>({
    url: '/api/admin/virtual-users/data',
    method: 'DELETE',
  });
}

export function adminResetVirtualUsers(): Promise<{ ok: true }> {
  return request<{ ok: true }>({
    url: '/api/admin/virtual-users',
    method: 'DELETE',
  });
}
