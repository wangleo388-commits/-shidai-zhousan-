/** 替代平台 getEnv：把 vite 注入的环境变量收敛成一个只读对象 */
export function getEnv(): {
  apiBase: string;
  assetsBase: string;
  mode: string;
} {
  return {
    apiBase: (import.meta.env.VITE_API_BASE as string) || '',
    assetsBase: (import.meta.env.VITE_ASSETS_BASE as string) || '',
    mode: import.meta.env.MODE,
  };
}

export default getEnv;
