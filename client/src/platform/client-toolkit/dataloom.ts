import axios from 'axios';

const TOKEN_KEY = 'shidai_zhousan_token';

function authHeaders(): Record<string, string> {
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    return token ? { 'X-App-Auth-Token': `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export interface UploadedFileInfo {
  bucket_id: string;
  file_path: string;
  download_url: string;
  file_name: string;
  size_bytes: number;
  mime_type: string;
}

export interface UploadResponse {
  data: UploadedFileInfo | null;
  error: unknown;
}

export interface RemoveResponse {
  data: { removed: number } | null;
  error: unknown;
}

const apiBase = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

/**
 * 替代平台 dataloom.storage：
 * 上传打到自建服务端的 /api/uploads（落到本机 uploads/ 目录），
 * 返回结构与原来的 supabase 风格保持一致，页面代码不用改。
 */
export function getDataloom() {
  return {
    storage: {
      from: (bucketId: string) => ({
        uploadFile: async (file: File): Promise<UploadResponse> => {
          try {
            const body = new FormData();
            body.append('file', file);
            const response = await axios.post<UploadedFileInfo>(
              `${apiBase}/api/uploads`,
              body,
              { headers: authHeaders(), timeout: 60000 },
            );
            return {
              data: { ...response.data, bucket_id: response.data.bucket_id || bucketId },
              error: null,
            };
          } catch (error: unknown) {
            return { data: null, error };
          }
        },
        remove: async (paths: string[]): Promise<RemoveResponse> => {
          try {
            const response = await axios.delete<{ removed: number }>(
              `${apiBase}/api/uploads`,
              { headers: authHeaders(), data: { paths } },
            );
            return { data: response.data, error: null };
          } catch (error: unknown) {
            return { data: null, error };
          }
        },
      }),
    },
  };
}
