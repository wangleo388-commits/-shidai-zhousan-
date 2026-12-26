import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { logger } from '@lark-apaas/client-toolkit/logger';
import { isThemeName, type ThemeName } from '@shared/api.interface';
import { authApi } from '@client/src/api';
import { useAuth } from '@client/src/lib/auth';

const THEME_STORAGE_KEY = 'shidai_zhousan_theme';

interface ThemeContextValue {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function readStoredTheme(): ThemeName {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored && isThemeName(stored) ? stored : 'default';
  } catch {
    return 'default';
  }
}

function storeTheme(theme: ThemeName): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // 本地存储不可用时仅保留当前会话主题
  }
}

function applyTheme(theme: ThemeName): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = 'light';
}

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [theme, setThemeState] = useState<ThemeName>(() => readStoredTheme());
  const syncedUserIdRef = useRef<string | null>(null);

  useLayoutEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!user) {
      syncedUserIdRef.current = null;
      return;
    }
    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;
    const accountTheme: ThemeName = isThemeName(user.theme)
      ? user.theme
      : 'default';
    setThemeState(accountTheme);
    storeTheme(accountTheme);
  }, [user]);

  const setTheme = useCallback(
    (next: ThemeName): void => {
      setThemeState(next);
      storeTheme(next);
      if (user) {
        authApi.updateTheme({ theme: next }).catch((error: unknown) => {
          logger.warn('主题偏好同步失败', error);
        });
      }
    },
    [user],
  );

  const toggleTheme = useCallback((): void => {
    const order: ThemeName[] = ['default', 'winter', 'christmas'];
    const currentIndex = order.indexOf(theme);
    setTheme(order[(currentIndex + 1) % order.length] ?? 'default');
  }, [theme, setTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme 必须在 ThemeProvider 内使用');
  }
  return context;
}
