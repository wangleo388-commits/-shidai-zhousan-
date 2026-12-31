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
const THEME_MANUAL_KEY = 'shidai_zhousan_theme_manual';
const THEME_RELEASE_KEY = 'shidai_zhousan_theme_release';
const THEME_RELEASE = 'newyear-2027';
const DEFAULT_THEME: ThemeName = 'newyear';

interface ThemeContextValue {
  theme: ThemeName;
  setTheme: (theme: ThemeName) => void;
  chooseTheme: (theme: ThemeName) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function readStoredTheme(): ThemeName {
  try {
    const release = window.localStorage.getItem(THEME_RELEASE_KEY);
    if (release !== THEME_RELEASE) {
      window.localStorage.setItem(THEME_RELEASE_KEY, THEME_RELEASE);
      window.localStorage.setItem(THEME_STORAGE_KEY, DEFAULT_THEME);
      return DEFAULT_THEME;
    }
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored && isThemeName(stored) ? stored : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

function hasManualThemeChoice(): boolean {
  try {
    return window.localStorage.getItem(THEME_MANUAL_KEY) === '1';
  } catch {
    return false;
  }
}

function markManualThemeChoice(): void {
  try {
    window.localStorage.setItem(THEME_MANUAL_KEY, '1');
  } catch {
    // 忽略隐私模式等写入失败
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

  useEffect(() => {
    if (!user) {
      syncedUserIdRef.current = null;
      return;
    }
    if (syncedUserIdRef.current === user.id) return;
    syncedUserIdRef.current = user.id;
    // 用户在本设备手动选过主题时，以本地选择为准；
    // 否则无论账号里存的是不是旧默认主题，都进入新的默认元旦主题。
    if (hasManualThemeChoice()) {
      const localTheme = readStoredTheme();
      setThemeState(localTheme);
      storeTheme(localTheme);
      return;
    }
    setTheme(DEFAULT_THEME);
  }, [user, setTheme]);

  const chooseTheme = useCallback(
    (next: ThemeName): void => {
      markManualThemeChoice();
      setTheme(next);
    },
    [setTheme],
  );

  const toggleTheme = useCallback((): void => {
    const order: ThemeName[] = ['default', 'winter', 'christmas', 'newyear'];
    const currentIndex = order.indexOf(theme);
    chooseTheme(order[(currentIndex + 1) % order.length] ?? DEFAULT_THEME);
  }, [theme, chooseTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, setTheme, chooseTheme, toggleTheme }),
    [theme, setTheme, chooseTheme, toggleTheme],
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
