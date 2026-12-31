import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { AdminPermission } from '@shared/api.interface';
import { useAuth } from '@client/src/lib/auth';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { OverviewPanel } from './OverviewPanel';
import { RegistrationsPanel } from './RegistrationsPanel';
import { ArticlesPanel } from './ArticlesPanel';
import { JournalPanel } from './JournalPanel';
import { SubjournalsPanel } from './SubjournalsPanel';
import { CommentsPanel } from './CommentsPanel';
import { UsersPanel } from './UsersPanel';
import { PermissionsPanel } from './PermissionsPanel';
import { AuditLogsPanel } from './AuditLogsPanel';
import { InviteCodesPanel } from './InviteCodesPanel';
import { AnnouncementsPanel } from './AnnouncementsPanel';
import { EntryNoticePanel } from './EntryNoticePanel';
import { ActivitiesPanel } from './ActivitiesPanel';
import { PollsPanel } from './PollsPanel';
import { SettingsPanel } from './SettingsPanel';
import { VirtualUsersPanel } from './VirtualUsersPanel';
import { AccessLogPanel } from './AccessLogPanel';
import { AdminNotificationsPanel } from './AdminNotificationsPanel';
import { cn } from '@/lib/utils';

type AdminTabKey =
  | 'overview'
  | 'registrations'
  | 'articles'
  | 'journal'
  | 'subjournals'
  | 'comments'
  | 'users'
  | 'permissions'
  | 'audit'
  | 'invite-codes'
  | 'announcements'
  | 'entry-notice'
  | 'activities'
  | 'polls'
  | 'virtual-users'
  | 'access-log'
  | 'messages'
  | 'settings';

interface AdminTab {
  key: AdminTabKey;
  label: string;
  en: string;
  limitedLabel?: string;
  permission?: AdminPermission;
}

const TABS: AdminTab[] = [
  { key: 'overview', label: '概览', en: 'Overview' },
  {
    key: 'registrations',
    label: '注册审核',
    en: 'Registrations',
    permission: 'registration_review',
  },
  {
    key: 'articles',
    label: '文章审核',
    en: 'Articles',
    permission: 'article_review',
  },
  { key: 'journal', label: '总刊管理', en: 'Journal' },
  {
    key: 'subjournals',
    label: '子刊管理',
    en: 'Journals',
    limitedLabel: '子刊审核',
    permission: 'subjournal_review',
  },
  {
    key: 'comments',
    label: '评论管理',
    en: 'Comments',
    permission: 'comment_moderation',
  },
  { key: 'users', label: '用户管理', en: 'Users' },
  { key: 'permissions', label: '权限总览', en: 'Permissions' },
  { key: 'audit', label: '审计记录', en: 'Audit log' },
  { key: 'invite-codes', label: '邀请码', en: 'Invite codes' },
  { key: 'announcements', label: '公告', en: 'Notices' },
  { key: 'entry-notice', label: '入站公告', en: 'Entry notice' },
  { key: 'activities', label: '活动', en: 'Activities' },
  { key: 'polls', label: '投票', en: 'Polls' },
  { key: 'virtual-users', label: '虚拟读者', en: 'Virtual readers' },
  { key: 'access-log', label: '访问日志', en: 'Access log' },
  { key: 'messages', label: '消息推送', en: 'Messages' },
  { key: 'settings', label: '站点设置', en: 'Site settings' },
];

const AdminPage = () => {
  const { user, loading } = useAuth();
  const [selectedTab, setSelectedTab] = useState<AdminTabKey | null>(null);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-5 px-6 py-12 sm:px-8">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-12 w-56" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 sm:px-8">
        <p className="eyebrow">Admin</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight">
          需要管理员权限
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#6F6F6F]">
          请先登录超级管理员或被授予审核权限的账号后再访问后台。
        </p>
        <Link
          to="/login?redirect=%2Fadmin"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
        >
          去登录
          <span className="en-label ml-2 hidden sm:inline">Sign in</span>
        </Link>
      </div>
    );
  }

  const isSuperAdmin = user.role === 'admin';
  const allowedTabs = TABS.filter((tab) =>
    isSuperAdmin
      ? true
      : tab.permission !== undefined &&
        user.adminPermissions.includes(tab.permission),
  );

  if (allowedTabs.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 sm:px-8">
        <p className="eyebrow">Admin</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight">
          当前账号没有后台权限
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#6F6F6F]">
          管理员控制台仅对超级管理员或获得有限管理员权限的账号开放。你仍然可以使用站内的写作、投稿与互动功能。
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
        >
          返回首页
          <span className="en-label ml-2 hidden sm:inline">Back home</span>
        </Link>
      </div>
    );
  }

  const activeTab =
    selectedTab && allowedTabs.some((tab) => tab.key === selectedTab)
      ? selectedTab
      : allowedTabs[0].key;

  return (
    <div className="admin-shell mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <header>
        <p className="eyebrow">{isSuperAdmin ? 'Admin · Console' : 'Review Desk'}</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight sm:text-5xl">
          {isSuperAdmin ? '管理员控制台' : '审核工作台'}
          <span className="ml-3 inline-block align-baseline text-[11px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] sm:text-xs">
            {isSuperAdmin ? 'Admin Console' : 'Review Desk'}
          </span>
        </h1>
        <p className="font-display mt-3 text-base italic text-[#6F6F6F]">
          Editorial & moderation workspace
        </p>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#6F6F6F]">
          {isSuperAdmin
            ? '审核注册与投稿、管理子刊、评论、用户、权限、审计记录、邀请码、公告、活动与站点设置。'
            : '仅显示你被授权的审核模块。权限由超级管理员分配，收回后接口会立即失效。'}
        </p>
      </header>

      <div
        className="mt-10 flex gap-6 overflow-x-auto border-b border-black/10"
        role="tablist"
        aria-label="管理员控制台标签"
      >
        {allowedTabs.map((tab) => {
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`admin-tab-${tab.key}`}
              aria-selected={selected}
              aria-controls={`admin-panel-${tab.key}`}
              onClick={() => setSelectedTab(tab.key)}
              className={cn(
                '-mb-px shrink-0 border-b-2 pb-3 text-sm whitespace-nowrap transition-colors',
                selected
                  ? 'border-black text-black'
                  : 'border-transparent text-[#6F6F6F] hover:text-black',
              )}
            >
              {isSuperAdmin ? tab.label : (tab.limitedLabel ?? tab.label)}
              <span className="en-label ml-1.5 hidden xl:inline">{tab.en}</span>
            </button>
          );
        })}
      </div>

      <div
        className="mt-8"
        role="tabpanel"
        id={`admin-panel-${activeTab}`}
        aria-labelledby={`admin-tab-${activeTab}`}
      >
        {activeTab === 'overview' ? <OverviewPanel /> : null}
        {activeTab === 'registrations' ? <RegistrationsPanel /> : null}
        {activeTab === 'articles' ? <ArticlesPanel /> : null}
        {activeTab === 'journal' ? <JournalPanel /> : null}
        {activeTab === 'subjournals' ? <SubjournalsPanel /> : null}
        {activeTab === 'comments' ? <CommentsPanel /> : null}
        {activeTab === 'users' ? <UsersPanel /> : null}
        {activeTab === 'permissions' ? <PermissionsPanel /> : null}
        {activeTab === 'audit' ? <AuditLogsPanel /> : null}
        {activeTab === 'invite-codes' ? <InviteCodesPanel /> : null}
        {activeTab === 'announcements' ? <AnnouncementsPanel /> : null}
        {activeTab === 'entry-notice' ? <EntryNoticePanel /> : null}
        {activeTab === 'activities' ? <ActivitiesPanel /> : null}
        {activeTab === 'polls' ? <PollsPanel /> : null}
        {activeTab === 'virtual-users' ? <VirtualUsersPanel /> : null}
        {activeTab === 'access-log' ? <AccessLogPanel /> : null}
        {activeTab === 'messages' ? <AdminNotificationsPanel /> : null}
        {activeTab === 'settings' ? <SettingsPanel /> : null}
      </div>
    </div>
  );
};

export default AdminPage;
