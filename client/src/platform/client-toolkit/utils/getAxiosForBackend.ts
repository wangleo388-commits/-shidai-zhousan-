import axios, { type AxiosRequestConfig, type AxiosResponse } from 'axios';

/**
 * 替代平台 axiosForBackend。
 * 自建部署时后端同源（或由 VITE_API_BASE 指定），不再需要平台网关地址。
 */
const baseURL = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

export const backendAxios = axios.create({
  baseURL,
  timeout: 20000,
});

export async function axiosForBackend<T = unknown>(
  config: AxiosRequestConfig,
): Promise<AxiosResponse<T>> {
  return backendAxios.request<T>(config);
}

export const axiosForBackendDefault = backendAxios;
