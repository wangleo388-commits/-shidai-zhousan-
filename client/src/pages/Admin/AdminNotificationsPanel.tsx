import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Search, Send, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminNotificationRecipient, AdminSendNotificationRequest } from '@shared/api.interface';
import { notificationsApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

export const AdminNotificationsPanel = () => {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<'single' | 'broadcast'>('single');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selected, setSelected] = useState<AdminNotificationRecipient | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const recipientsQuery = useQuery({
    queryKey: ['admin', 'notif-recipients', debouncedSearch],
    queryFn: () => notificationsApi.adminListRecipients(debouncedSearch),
    enabled: mode === 'single',
  });

  const recentQuery = useQuery({
    queryKey: ['admin', 'notif-recent'],
    queryFn: () => notificationsApi.adminRecentPushes(),
  });

  const sendMutation = useMutation({
    mutationFn: (body: AdminSendNotificationRequest) =>
      notificationsApi.adminSendNotification(body),
    onSuccess: (res, variables) => {
      toast.success(
        variables.broadcast
          ? `官方消息推送成功，共发送给 ${res.sent} 位用户`
          : `消息已发送给目标用户`,
      );
      setTitle('');
      setContent('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'notif-recent'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, '发送消息失败，请稍后重试'));
    },
  });

  const canSubmit =
    title.trim().length > 0 &&
    content.trim().length > 0 &&
    (mode === 'broadcast' || Boolean(selected || search.trim())) &&
    !sendMutation.isPending;

  return (
    <div className="space-y-10">
      <section className="rounded-2xl border border-black/10 bg-white/50 p-5 sm:p-6">
        <h2 className="text-lg font-medium">发送站内消息</h2>
        <p className="mt-1 text-sm text-[#6F6F6F]">
          仅超级管理员可用。可给指定用户发送私信，或向全体注册用户推送官方消息（不发给虚拟账号）。
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-md">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors',
              mode === 'single'
                ? 'border-black bg-black text-white'
                : 'border-black/15 bg-white/70 text-[#6F6F6F]',
            )}
          >
            <UserRound className="size-4" />
            发给指定用户
          </button>
          <button
            type="button"
            onClick={() => setMode('broadcast')}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors',
              mode === 'broadcast'
                ? 'border-black bg-black text-white'
                : 'border-black/15 bg-white/70 text-[#6F6F6F]',
            )}
          >
            <Megaphone className="size-4" />
            全体官方推送
          </button>
        </div>

        {mode === 'single' ? (
          <div className="mt-5 max-w-xl space-y-3">
            <div>
              <label className="text-sm font-medium">选择接收用户</label>
              <div className="relative mt-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8a827c]" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (selected) setSelected(null);
                  }}
                  placeholder="输入用户名或昵称搜索（也可直接输入完整用户名发送）"
                  className="pl-9"
                />
              </div>
              {selected ? (
                <div className="mt-2 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-sm text-emerald-900">
                  <span>
                    已选择：<strong>{selected.nickname}</strong>（@{selected.username}）
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="text-xs underline"
                  >
                    更换
                  </button>
                </div>
              ) : null}
              {!selected && (recipientsQuery.data?.items.length ?? 0) > 0 ? (
                <div className="mt-2 max-h-52 divide-y divide-black/5 overflow-y-auto rounded-xl border border-black/10 bg-white/80">
                  {recipientsQuery.data?.items.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelected(u);
                        setSearch(u.username);
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-black/[0.03]"
                    >
                      <span>
                        {u.nickname}
                        <span className="ml-2 text-xs text-[#8a827c]">@{u.username}</span>
                      </span>
                      <span className="text-xs text-[#8f1722]">选择</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
            将推送给所有「已通过审核、非虚拟」的注册账号，每位用户会收到一条独立的官方消息。
          </p>
        )}

        <div className="mt-5 space-y-4 max-w-xl">
          <div>
            <label className="text-sm font-medium">消息标题</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="例如：元旦特刊征文开启 / 关于你的文章调整"
              className="mt-2"
            />
          </div>
          <div>
            <label className="text-sm font-medium">消息正文</label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={2000}
              rows={5}
              placeholder="输入要发送给用户的内容……"
              className="mt-2"
            />
          </div>
          <Button
            type="button"
            onClick={() =>
              sendMutation.mutate(
                mode === 'broadcast'
                  ? { broadcast: true, title: title.trim(), content: content.trim() }
                  : {
                      recipientId: selected?.id,
                      username: selected ? undefined : search.trim() || undefined,
                      title: title.trim(),
                      content: content.trim(),
                    },
              )
            }
            disabled={!canSubmit}
            className="rounded-full"
          >
            <Send className="mr-1.5 size-4" />
            {sendMutation.isPending
              ? '发送中…'
              : mode === 'broadcast'
                ? '发送官方推送'
                : '发送私信'}
          </Button>
        </div>
      </section>

      <section>
        <h3 className="text-base font-medium">最近发送的官方消息</h3>
        <div className="mt-4 space-y-3">
          {recentQuery.data?.items.length ? (
            recentQuery.data.items.map((item, idx) => (
              <div
                key={`${item.sentAt}-${idx}`}
                className="rounded-xl border border-black/10 bg-white/60 px-4 py-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6F6F6F]">
                  <span className="rounded-full bg-red-50 px-2 py-0.5 font-medium text-red-700">
                    {item.type === 'official' ? '官方推送' : '官方私信'} · {item.recipientCount} 人收到
                  </span>
                  <span>{formatDateTime(item.sentAt)}</span>
                </div>
                <p className="mt-2 text-sm font-medium">{item.title}</p>
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#6F6F6F]">
                  {item.content}
                </p>
              </div>
            ))
          ) : (
            <p className="text-sm text-[#6F6F6F]">还没有发送过官方消息。</p>
          )}
        </div>
      </section>
    </div>
  );
};
