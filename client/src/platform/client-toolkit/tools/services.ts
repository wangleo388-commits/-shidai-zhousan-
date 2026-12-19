/**
 * 平台 business-ui 脚手架组件用到的类型与服务占位。
 * 这些组件（user-select / chat-select / department-select）当前站点并未使用，
 * 保留导出只是为了让遗留代码通过类型检查。
 */

export type AccountType = 'internal' | 'external';

export interface I18nTextLike {
  zh?: string;
  en?: string;
}

export interface DepartmentInfo {
  id: string;
  name?: string;
  [key: string]: unknown;
}

export interface SearchAvatar {
  avatar_url?: string;
  color?: string;
  [key: string]: unknown;
}

export interface UserInfo {
  user_id: string;
  name?: string;
  [key: string]: unknown;
}

export interface ChatInfo {
  chat_id: string;
  name?: string;
  [key: string]: unknown;
}

export interface UserProfileData {
  user_id: string;
  [key: string]: unknown;
}

export type SearchUsersParams = Record<string, unknown>;
export type SearchUsersResponse = { items: UserInfo[] };
export type BatchGetUsersResponse = { items: UserInfo[] };
export type SearchDepartmentsParams = Record<string, unknown>;
export type SearchDepartmentsResponse = { items: DepartmentInfo[] };
export type SearchChatsParams = Record<string, unknown>;
export type SearchChatsResponse = { items: ChatInfo[] };
export type BatchGetChatsResponse = { items: ChatInfo[] };
export type ConvertExternalContactResponse = { items: UserInfo[] };

const notSupported = (): never => {
  throw new Error('当前部署未接入平台通讯录/群组能力');
};

export const UserService = {
  search: notSupported,
  batchGet: notSupported,
  convertExternalContact: notSupported,
};

export const DepartmentService = {
  search: notSupported,
};

export const ChatService = {
  search: notSupported,
  batchGet: notSupported,
};

export const UserProfileService = {
  get: notSupported,
};

export function getAssetsUrl(path: string): string {
  return path;
}
