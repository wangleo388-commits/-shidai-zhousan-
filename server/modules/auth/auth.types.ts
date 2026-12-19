import type { Request } from 'express';
import type {
  AccountType,
  AdminPermission,
  ThemeName,
  UserRole,
  UserStatus,
} from '@shared/api.interface';

export interface AppUserContext {
  id: string;
  username: string;
  nickname: string;
  email: string;
  contactInfo: string;
  showEmail: boolean;
  showContact: boolean;
  accountType: AccountType;
  role: UserRole;
  status: UserStatus;
  theme: ThemeName;
  adminPermissions: AdminPermission[];
}

export type AppRequest = Request & { appUser?: AppUserContext };

export function extractPostgresErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const { code, cause } = current as { code?: unknown; cause?: unknown };
    if (typeof code === 'string') return code;
    current = cause;
  }
  return undefined;
}
