import type { ReactNode } from 'react';

interface AppContainerProps {
  children: ReactNode;
  defaultTheme?: 'light' | 'dark';
}

/**
 * 替代平台 AppContainer：只负责一个撑满视口的根容器。
 * 主题由站点自己的 ThemeProvider 管，这里不注入平台样式。
 */
export const AppContainer = ({ children }: AppContainerProps) => (
  <div className="min-h-screen w-full" data-app-root>
    {children}
  </div>
);

export default AppContainer;
