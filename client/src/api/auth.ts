import type {
  AuthResponse,
  ChangePasswordRequest,
  LoginRequest,
  MeResponse,
  RegisterRequest,
  RegisterResponse,
  ResubmitRequest,
  UpdateProfileRequest,
  UpdateThemeRequest,
} from '@shared/api.interface';
import { request } from './http';

export function register(body: RegisterRequest): Promise<RegisterResponse> {
  return request<RegisterResponse>({
    url: '/api/auth/register',
    method: 'POST',
    data: body,
  });
}

export function resubmit(body: ResubmitRequest): Promise<RegisterResponse> {
  return request<RegisterResponse>({
    url: '/api/auth/resubmit',
    method: 'POST',
    data: body,
  });
}

export function login(body: LoginRequest): Promise<AuthResponse> {
  return request<AuthResponse>({
    url: '/api/auth/login',
    method: 'POST',
    data: body,
  });
}

export function getMe(): Promise<MeResponse> {
  return request<MeResponse>({ url: '/api/auth/me', method: 'GET' });
}

export function updateProfile(
  body: UpdateProfileRequest,
): Promise<MeResponse> {
  return request<MeResponse>({
    url: '/api/auth/profile',
    method: 'PATCH',
    data: body,
  });
}

export function changePassword(
  body: ChangePasswordRequest,
): Promise<{ ok: boolean }> {
  return request<{ ok: boolean }>({
    url: '/api/auth/password',
    method: 'PATCH',
    data: body,
  });
}

export function updateTheme(body: UpdateThemeRequest): Promise<MeResponse> {
  return request<MeResponse>({
    url: '/api/auth/theme',
    method: 'PATCH',
    data: body,
  });
}
