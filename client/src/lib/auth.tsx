import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  AuthUser,
  LoginRequest,
  RegisterRequest,
  RegisterResponse,
  ResubmitRequest,
  UpdateProfileRequest,
} from '@shared/api.interface';
import { authApi } from '@client/src/api';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
} from '@client/src/api/http';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (input: LoginRequest) => Promise<AuthUser>;
  register: (input: RegisterRequest) => Promise<RegisterResponse>;
  resubmit: (input: ResubmitRequest) => Promise<RegisterResponse>;
  logout: () => void;
  updateProfile: (input: UpdateProfileRequest) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .getMe()
      .then((response) => {
        if (!cancelled) setUser(response.user);
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredToken();
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (input: LoginRequest): Promise<AuthUser> => {
    const response = await authApi.login(input);
    setStoredToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const register = useCallback(
    async (input: RegisterRequest): Promise<RegisterResponse> => {
      return authApi.register(input);
    },
    [],
  );

  const resubmit = useCallback(
    async (input: ResubmitRequest): Promise<RegisterResponse> => {
      return authApi.resubmit(input);
    },
    [],
  );

  const logout = useCallback((): void => {
    clearStoredToken();
    setUser(null);
  }, []);

  const updateProfile = useCallback(
    async (input: UpdateProfileRequest): Promise<void> => {
      const response = await authApi.updateProfile(input);
      setUser(response.user);
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      register,
      resubmit,
      logout,
      updateProfile,
    }),
    [user, loading, login, register, resubmit, logout, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth 必须在 AuthProvider 内使用');
  }
  return context;
}
