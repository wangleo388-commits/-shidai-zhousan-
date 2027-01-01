import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Heart, Mail, Megaphone, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { NotificationType, UserNotificationItem } from '@shared/api.interface';
import { notificationsApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';

type TabKey = 'all' | 'unread' | 'like' | 'comment' | 'official';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'unread', label: '未读' },
  { key: 'like', label: '点赞' },
  { key: 'comment', label: '评论' },
  { key: 'official', label: '官方消息' },
];

const TYPE_META: Record<NotificationType, { label: string; icon: typeof Heart; badgeClass: string }> = {
  like: {
    label: '点赞通知',
    icon: Heart,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  comment: {
    label: '评论消息',
    icon: MessageCircle,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  official: {
    label: '官方推送',
    icon: Megaphone,
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
  },
  direct: {
    label: '官方私信',
    icon: Mail,
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
};

const NotificationsPage = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>('all');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const params = (() => {
    if (tab === 'unread') return { unreadOnly: true, page, pageSize };
    if (tab === 'like') return { type: 'like' as const, page, pageSize };
    if (tab === 'comment') return { type: 'comment' as const, page, pageSize };
    if (tab === 'official') return { type: 'official' as const, page, pageSize };
    return { page, pageSize };
  })();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', 'list', tab, page, user?.id],
    queryFn: () => notificationsApi.listNotifications(params),
    enabled: Boolean(user),
    placeholderData: keepPreviousData,
  });

  const refreshNotifications = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const readMutation = useMutation({
    mutationFn: (ids: string[]) => notificationsApi.markRead(ids),
    onSuccess: refreshNotifications,
  });

  const readAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      toast.success('已全部标记为已读');
      refreshNotifications();
    },
  });

  const openItem = (item: UserNotificationItem) => {
    if (!item.isRead) readMutation.mutate([item.id]);
    if (item.articleId) navigate(`/articles/${item.articleId}`);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-12 sm:px-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 sm:px-8">
        <p className="eyebrow">Messages</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight">消息通知</h1>
        <p className="mt-4 text-sm text-[#6F6F6F]">登录后即可查看点赞、评论与官方推送消息。</p>
        <Link
          to="/login?redirect=%2Fnotifications"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-black px-6 py-2.5 text-sm text-white"
        >
          去登录
        </Link>
      </div>
    );
  }

  const unreadCount = data?.unreadCount ?? 0;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">Messages · Inbox</p>
          <h1 className="font-display mt-3 text-4xl font-normal tracking-tight sm:text-5xl">
            消息通知
          </h1>
          <p className="mt-3 text-sm text-[#6F6F6F]">
            文章获赞（不公开点赞人）、收到的评论、官方消息推送都会汇总在这里。
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => readAllMutation.mutate()}
          disabled={unreadCount === 0 || readAllMutation.isPending}
          className="gap-1.5 rounded-full"
        >
          <CheckCheck className="size-4" />
          全部标为已读
        </Button>
      </div>

      <div className="mt-8 flex flex-wrap gap-2 border-b border-black/10 pb-3">
        {TABS.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                setPage(1);
              }}
              className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                active
                  ? 'border-black bg-black text-white'
                  : 'border-black/10 bg-white/60 text-[#5d554f] hover:text-black'
              }`}
            >
              {item.label}
              {item.key === 'unread' && unreadCount > 0 ? (
                <span className="ml-1.5 text-xs opacity-85">({unreadCount})</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-6 space-y-3">
        {isLoading ? (
          [0, 1, 2].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)
        ) : data && data.items.length > 0 ? (
          data.items.map((item) => {
            const meta = TYPE_META[item.type];
            const Icon = meta.icon;
            return (
              <article
                key={item.id}
                onClick={() => openItem(item)}
                role={item.articleId ? 'link' : undefined}
                tabIndex={item.articleId ? 0 : undefined}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') openItem(item);
                }}
                className={`rounded-2xl border p-4 transition sm:p-5 ${
                  item.isRead
                    ? 'border-black/8 bg-white/55'
                    : 'border-black/15 bg-white/90 shadow-sm'
                } ${item.articleId ? 'cursor-pointer hover:border-black/30 hover:shadow-md' : ''}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}
                    >
                      <Icon className="size-3.5" />
                      {meta.label}
                    </span>
                    {!item.isRead ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#c92d33]">
                        <span className="size-1.5 rounded-full bg-[#c92d33]" />
                        未读
                      </span>
                    ) : null}
                  </div>
                  <span className="text-xs text-[#8a827c]">{formatDateTime(item.createdAt)}</span>
                </div>
                <h2 className="mt-3 text-base font-semibold text-[#2a2320]">{item.title}</h2>
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#5a4f48]">
                  {item.content}
                </p>
                {item.articleId ? (
                  <p className="mt-2.5 text-xs font-medium text-[#8f1722]">点击查看文章 →</p>
                ) : null}
              </article>
            );
          })
        ) : (
          <div className="rounded-2xl border border-dashed border-black/15 px-6 py-16 text-center">
            <Bell className="mx-auto size-8 text-[#b8aca3]" />
            <p className="mt-3 text-sm text-[#6F6F6F]">这个分类下暂时没有消息</p>
          </div>
        )}
      </div>

      {data && data.total > pageSize ? (
        <div className="mt-8 flex items-center justify-between text-sm">
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            上一页
          </Button>
          <span className="text-[#6F6F6F]">
            第 {page} / {totalPages} 页 · 共 {data.total} 条
          </span>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            下一页
          </Button>
        </div>
      ) : null}
    </div>
  );
};

export default NotificationsPage;
