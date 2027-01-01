import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Sparkles, Users, Play, Trash2, Heart } from 'lucide-react';
import { toast } from 'sonner';
import { virtualUsersApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const QUERY_KEY = ['admin', 'virtual-users'];

export const VirtualUsersPanel = () => {
  const queryClient = useQueryClient();
  const [confirmReset, setConfirmReset] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: () => virtualUsersApi.adminGetVirtualUsers(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    queryClient.invalidateQueries({ queryKey: ['articles'] });
  };

  const settingsMutation = useMutation({
    mutationFn: virtualUsersApi.adminUpdateVirtualUsersSettings,
    retry: false,
    onSuccess: (settings) => {
      toast.success(settings.enabled ? '模拟互动已开启' : '模拟互动已暂停');
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '设置失败，请稍后重试'));
    },
  });

  const generateMutation = useMutation({
    mutationFn: virtualUsersApi.adminGenerateVirtualUsers,
    retry: false,
    onSuccess: (result) => {
      toast.success(`已创建 ${result.created} 个虚拟用户，当前共 ${result.total} 个`);
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '创建虚拟用户失败'));
    },
  });

  const runMutation = useMutation({
    mutationFn: () => virtualUsersApi.adminRunVirtualSimulation(),
    retry: false,
    onSuccess: (result) => {
      toast.success(
        `已处理 ${result.seededArticles} 篇新文章，新增浏览 ${result.addedViews} 次、点赞 ${result.addedLikes} 个`,
      );
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '模拟执行失败，请稍后重试'));
    },
  });

  const boostMutation = useMutation({
    mutationFn: virtualUsersApi.adminBoostAllArticles,
    retry: false,
    onSuccess: (result) => {
      toast.success(
        `已为 ${result.boostedArticles} 篇文章各 +${result.addedLikes} 赞、+${result.addedViews} 浏览`,
      );
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '批量点赞失败，请稍后重试'));
    },
  });

  const clearMutation = useMutation({
    mutationFn: virtualUsersApi.adminClearVirtualData,
    retry: false,
    onSuccess: () => {
      toast.success('已清空所有模拟浏览与点赞');
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '清空失败，请稍后重试'));
    },
  });

  const resetMutation = useMutation({
    mutationFn: virtualUsersApi.adminResetVirtualUsers,
    retry: false,
    onSuccess: () => {
      setConfirmReset(false);
      toast.success('虚拟用户与模拟数据已重置');
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '重置失败，请稍后重试'));
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="border-l-2 border-black py-6 pl-4">
        <p className="text-sm text-black">
          {getApiErrorMessage(error, '虚拟用户数据加载失败，请稍后重试')}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4 rounded-full border-black/15"
          onClick={() => refetch()}
        >
          <RefreshCw className="size-3.5" />
          重试
        </Button>
      </div>
    );
  }

  const { settings, items } = data;
  const stats = [
    { label: '虚拟账号', value: data.total },
    { label: '模拟浏览', value: data.virtualViews },
    { label: '模拟点赞', value: data.virtualLikes },
    { label: '已规划文章', value: data.plannedArticles },
    { label: '待处理文章', value: data.waitingArticles },
  ];

  return (
    <div className="space-y-10">
      <section aria-labelledby="virtual-intro-heading">
        <h2
          id="virtual-intro-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          虚拟读者
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6F6F6F]">
          这里创建的虚拟账号只在后台可见，不会出现在注册审核、用户管理或前台页面。
          文章发布满 1 小时后，系统会把浏览补到 15–20 次；点赞 3–5 个会在之后几天里陆续点上，
          之后每天还有少量回访，让新文章看起来一直有人读。
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              settingsMutation.mutate({ enabled: !settings.enabled })
            }
            disabled={settingsMutation.isPending}
            className={cn(
              'flex items-start justify-between gap-4 rounded-xl border px-5 py-4 text-left transition-colors',
              settings.enabled
                ? 'border-black bg-black text-white'
                : 'border-black/10 bg-white text-black hover:border-black/30',
            )}
          >
            <span>
              <span className="block text-sm font-medium">模拟互动</span>
              <span
                className={cn(
                  'mt-1 block text-xs',
                  settings.enabled ? 'text-white/70' : 'text-[#6F6F6F]',
                )}
              >
                {settings.enabled ? '正在自动运行' : '已暂停，不再产生新数据'}
              </span>
            </span>
            <span
              className={cn(
                'mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors',
                settings.enabled ? 'bg-white/25' : 'bg-black/10',
              )}
              aria-hidden="true"
            >
              <span
                className={cn(
                  'size-5 rounded-full bg-white transition-transform',
                  settings.enabled ? 'translate-x-5' : 'translate-x-0',
                )}
              />
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              settingsMutation.mutate({ dailyRevisit: !settings.dailyRevisit })
            }
            disabled={settingsMutation.isPending}
            className="flex items-start justify-between gap-4 rounded-xl border border-black/10 bg-white px-5 py-4 text-left text-black transition-colors hover:border-black/30"
          >
            <span>
              <span className="block text-sm font-medium">每日回访</span>
              <span className="mt-1 block text-xs text-[#6F6F6F]">
                {settings.dailyRevisit
                  ? '每篇文章每天增加 1–3 次浏览'
                  : '已关闭，浏览只补到基线'}
              </span>
            </span>
            <span
              className={cn(
                'mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors',
                settings.dailyRevisit ? 'bg-black' : 'bg-black/10',
              )}
              aria-hidden="true"
            >
              <span
                className={cn(
                  'size-5 rounded-full bg-white transition-transform',
                  settings.dailyRevisit ? 'translate-x-5' : 'translate-x-0',
                )}
              />
            </span>
          </button>
        </div>
      </section>

      <section aria-labelledby="virtual-stats-heading">
        <h2
          id="virtual-stats-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          当前状态
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-black/10 bg-black/10 sm:grid-cols-5">
          {stats.map((stat) => (
            <div key={stat.label} className="bg-white px-4 py-4">
              <p className="text-xs uppercase tracking-[0.12em] text-[#6F6F6F]">
                {stat.label}
              </p>
              <p className="tnum mt-2 text-2xl font-medium text-black">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
        <p className="tnum mt-3 text-xs text-[#6F6F6F]">
          上次运行：{data.lastRunAt ? formatDateTime(data.lastRunAt) : '还没有运行过'}
          ，系统每 10 分钟自动检查一次。
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={() => runMutation.mutate()}
            disabled={runMutation.isPending}
            className="rounded-full bg-black px-5 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
          >
            <Play className="size-3.5" />
            {runMutation.isPending ? '执行中…' : '立即模拟一次'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending}
            className="rounded-full border-black/15 px-5 py-2.5 text-sm"
          >
            <Users className="size-3.5" />
            {generateMutation.isPending ? '创建中…' : '补齐到 35 个虚拟用户'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => clearMutation.mutate()}
            disabled={clearMutation.isPending}
            className="rounded-full border-black/15 px-5 py-2.5 text-sm"
          >
            <Trash2 className="size-3.5" />
            {clearMutation.isPending ? '清理中…' : '清空模拟数据'}
          </Button>
        </div>

        <div className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] px-5 py-4">
          <p className="text-sm font-medium text-black">一键批量点赞</p>
          <p className="mt-1 text-xs leading-relaxed text-[#6F6F6F]">
            点击一次即为全部公开文章各增加 5 个点赞与 10 次浏览，用于手动补充互动数据。
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={() => boostMutation.mutate()}
              disabled={boostMutation.isPending}
              className="rounded-full bg-black px-5 py-2 text-sm text-white"
            >
              <Heart className="size-3.5" />
              {boostMutation.isPending ? '点赞中…' : '全文章 +5 赞 +10 浏览'}
            </Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="virtual-list-heading">
        <h2
          id="virtual-list-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          虚拟账号列表
          <span className="tnum ml-2 text-sm font-normal text-[#6F6F6F]">
            {items.length}
          </span>
        </h2>

        <div className="mt-4 border-t border-black/10">
          {items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-black/15 px-6 py-14 text-center">
              <Sparkles className="mx-auto size-5 text-[#6F6F6F]" />
              <p className="font-display mt-3 text-xl tracking-tight text-black">
                还没有虚拟用户
              </p>
              <p className="mt-2 text-sm text-[#6F6F6F]">
                点上面的「补齐到 35 个虚拟用户」即可创建。
              </p>
            </div>
          ) : (
            <ul>
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 border-b border-black/10 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-black">
                      {item.nickname}
                    </p>
                    <p className="tnum mt-1 truncate text-xs text-[#6F6F6F]">
                      {item.username} · 创建于 {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-6 text-xs text-[#6F6F6F]">
                    <span className="tnum">浏览 {item.views}</span>
                    <span className="tnum">点赞 {item.likes}</span>
                    <span className="tnum hidden sm:inline">
                      {item.lastActiveAt
                        ? `最近活跃 ${formatDateTime(item.lastActiveAt)}`
                        : '尚未活跃'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-6 rounded-xl border border-black/10 bg-black/[0.02] px-5 py-4">
          <p className="text-sm font-medium text-black">重置虚拟用户</p>
          <p className="mt-1 text-xs leading-relaxed text-[#6F6F6F]">
            会删除全部虚拟账号、模拟浏览与点赞，并把文章浏览量还原为真实浏览数。此操作不可恢复。
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {confirmReset ? (
              <>
                <Button
                  type="button"
                  onClick={() => resetMutation.mutate()}
                  disabled={resetMutation.isPending}
                  className="rounded-full bg-black px-5 py-2 text-sm text-white"
                >
                  {resetMutation.isPending ? '重置中…' : '确认重置'}
                </Button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-xs text-[#6F6F6F] underline decoration-1 underline-offset-4 hover:text-black"
                >
                  取消
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="text-xs text-black underline decoration-1 underline-offset-4 hover:text-[#6F6F6F]"
              >
                重置虚拟用户
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
