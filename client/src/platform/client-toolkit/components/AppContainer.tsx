import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

interface AppContainerProps {
  children: ReactNode;
  defaultTheme?: 'light' | 'dark';
}

/**
 * 替代平台 AppContainer：
 * 1. 提供全局 React Query 客户端（原平台由容器注入，脱离平台后需自建）
 * 2. 一个撑满视口的根容器；主题由站点自己的 ThemeProvider 管
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

export const AppContainer = ({ children }: AppContainerProps) => (
  <QueryClientProvider client={queryClient}>
    <div className="min-h-screen w-full" data-app-root>
      {children}
    </div>
  </QueryClientProvider>
);

export default AppContainer;
