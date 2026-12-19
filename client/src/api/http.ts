import { axiosForBackend } from '@lark-apaas/client-toolkit/utils/getAxiosForBackend';
import type { AxiosRequestConfig } from 'axios';

const TOKEN_STORAGE_KEY = 'shidai_zhousan_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // 存储不可用时仅保留内存登录态
  }
}

export function clearStoredToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // 忽略清理失败
  }
}

export async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const token = getStoredToken();
  const headers = {
    ...(config.headers ?? {}),
    ...(token ? { 'X-App-Auth-Token': `Bearer ${token}` } : {}),
  };
  const response = await axiosForBackend({ ...config, headers });
  if (response.status === 403) {
    const forbiddenError: { response: { data: unknown; status: number } } = {
      response: { data: response.data, status: response.status },
    };
    throw forbiddenError;
  }
  return response.data as T;
}
