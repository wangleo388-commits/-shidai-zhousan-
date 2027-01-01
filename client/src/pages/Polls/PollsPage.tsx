import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  POLL_REQUEST_STATUS_LABELS,
  type PollItem,
  type PollRequestItem,
} from '@shared/api.interface';
import { pollsApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
import { ChristmasArt } from '@client/src/components/christmas/ChristmasArt';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const percentage = (part: number, total: number) =>
  total <= 0 ? 0 : Math.round((part / total) * 100);

const PollCard = ({ poll }: { poll: PollItem }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string[]>(poll.myVotes);
  const myVotesKey = poll.myVotes.join(',');
  const open = poll.status === 'ongoing';

  useEffect(() => {
    setSelected(poll.myVotes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myVotesKey]);

  const voteMutation = useMutation({
    mutationFn: (optionIds: string[]) => pollsApi.votePoll(poll.id, optionIds),
    onSuccess: (_res, optionIds) => {
      toast.success('投票成功');
      setSelected(optionIds);
      void queryClient.invalidateQueries({ queryKey: ['polls'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '投票失败')),
  });

  const cancelMutation = useMutation({
    mutationFn: () => pollsApi.cancelVote(poll.id),
    onSuccess: () => {
      toast.success('已取消投票');
      setSelected([]);
      void queryClient.invalidateQueries({ queryKey: ['polls'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '取消失败')),
  });

  const voted = poll.myVotes.length > 0;
  const limit = poll.multiple ? Math.max(poll.maxChoices, 1) : 1;

  const toggle = (optionId: string) => {
    if (!poll.multiple) {
      setSelected([optionId]);
      return;
    }
    setSelected((prev) => {
      if (prev.includes(optionId)) return prev.filter((id) => id !== optionId);
      if (prev.length >= limit) {
        toast.error(`最多选择 ${limit} 项`);
        return prev;
      }
      return [...prev, optionId];
    });
  };

  return (
    <article className="border-b border-black/10 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-normal tracking-tight text-black sm:text-3xl">
            {poll.title}
          </h2>
          <p className="mt-2 text-xs text-[#6F6F6F]">
            {poll.multiple ? `多选 · 可勾选 1～${limit} 篇` : '单选'} ·{' '}
            {poll.voterCount} 人参与 · {poll.totalVotes} 票
            {poll.closesAt
              ? ` · 截止 ${formatDateTime(poll.closesAt)}`
              : ''}
            {poll.createdByName ? ` · 发起人 ${poll.createdByName}` : ''}
          </p>
        </div>
        <span
          className={cn(
            'inline-flex items-center rounded-full px-3 py-1 text-xs',
            open
              ? 'bg-[var(--primary)]/10 text-[var(--primary)]'
              : 'bg-black/5 text-[#6F6F6F]',
          )}
        >
          {open ? '进行中' : '已结束'}
        </span>
      </div>

      {poll.description ? (
        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#4A3B38]">
          {poll.description}
        </p>
      ) : null}

      <div className="mt-5 space-y-2">
        {poll.options.map((option) => {
          const active = selected.includes(option.id);
          const percent = percentage(option.votes, poll.totalVotes);
          return (
            <button
              key={option.id}
              type="button"
              disabled={!open}
              aria-pressed={active}
              onClick={() => toggle(option.id)}
              style={
                active
                  ? {
                      borderColor: '#b4222b',
                      backgroundColor: 'rgba(180, 34, 43, 0.10)',
                      backgroundImage: 'none',
                      boxShadow: '0 0 0 1px rgba(180, 34, 43, 0.28)',
                    }
                  : undefined
              }
              className={cn(
                'relative w-full overflow-hidden rounded-md border px-4 py-3 text-left transition-colors',
                active
                  ? 'border-[#b4222b] bg-[#b4222b]/10'
                  : 'border-black/12 hover:border-black/30',
                open ? 'cursor-pointer' : 'cursor-default',
              )}
            >
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-[var(--primary)]/10"
                style={{ width: `${percent}%` }}
              />
              <span className="relative flex items-center justify-between gap-4">
                <span className="flex items-center gap-3 text-sm text-black">
                  <span
                    aria-hidden
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center border-2 transition-colors',
                      poll.multiple ? 'rounded-md' : 'rounded-full',
                      active
                        ? 'border-[#b4222b] bg-[#b4222b] text-white'
                        : 'border-black/30 bg-white/90 text-transparent',
                    )}
                  >
                    <Check className="size-3.5 stroke-[3]" />
                  </span>
                  <span>{option.label}</span>
                </span>
                <span className="shrink-0 text-xs text-[#6F6F6F]">
                  {option.votes} 票 · {percent}%
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {open ? (
        user ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              size="sm"
              className="rounded-full"
              disabled={selected.length === 0 || voteMutation.isPending}
              onClick={() => voteMutation.mutate(selected)}
            >
              {voted ? '更新投票' : '提交投票'}
              {poll.multiple ? `（已选 ${selected.length} 项）` : ''}
            </Button>
            {poll.multiple ? (
              <span className="text-xs font-medium text-[#8f1722]">
                可多选：可勾选多篇后一次提交（最多 {limit} 项）
              </span>
            ) : null}
            {voted ? (
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate()}
              >
                取消我的投票
              </Button>
            ) : null}
          </div>
        ) : (
          <p className="mt-4 text-xs text-[#6F6F6F]">
            <Link to="/login" className="underline underline-offset-4">
              登录
            </Link>{' '}
            后即可投票。
          </p>
        )
      ) : null}
    </article>
  );
};

const RequestForm = () => {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [multiple, setMultiple] = useState(false);
  const [options, setOptions] = useState<string[]>(['', '']);

  const mutation = useMutation({
    mutationFn: () =>
      pollsApi.submitPollRequest({
        title: title.trim(),
        description: description.trim(),
        options: options.map((item) => item.trim()).filter(Boolean),
        multiple,
      }),
    onSuccess: () => {
      toast.success('申请已提交，等待管理员审核');
      setTitle('');
      setDescription('');
      setOptions(['', '']);
      setMultiple(false);
      void queryClient.invalidateQueries({ queryKey: ['poll-requests-mine'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '提交失败')),
  });

  const canSubmit =
    title.trim().length > 0 &&
    options.filter((item) => item.trim()).length >= 2 &&
    !mutation.isPending;

  return (
    <div className="rounded-lg border border-black/10 bg-[var(--card)]/40 p-5 sm:p-6">
      <h2 className="font-display text-xl font-normal text-black">
        申请发起投票
        <span className="en-label ml-2">Request a poll</span>
      </h2>
      <p className="mt-2 text-xs leading-relaxed text-[#6F6F6F]">
        填好标题和选项提交，管理员审核通过后会自动出现在投票列表里。
      </p>

      <div className="mt-4 space-y-3">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          placeholder="投票标题，例如：本期子刊封面用哪张图？"
        />
        <Textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="补充说明（可选）"
        />
        <div className="space-y-2">
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                value={option}
                onChange={(event) => {
                  const next = [...options];
                  next[index] = event.target.value;
                  setOptions(next);
                }}
                maxLength={120}
                placeholder={`选项 ${index + 1}`}
              />
              {options.length > 2 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="删除选项"
                  onClick={() =>
                    setOptions(options.filter((_, i) => i !== index))
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              ) : null}
            </div>
          ))}
          {options.length < 200 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => setOptions([...options, ''])}
            >
              <Plus className="size-3.5" />
              添加选项
            </Button>
          ) : null}
        </div>
        <label className="flex items-center gap-2 text-sm text-[#4A3B38]">
          <input
            type="checkbox"
            checked={multiple}
            onChange={(event) => setMultiple(event.target.checked)}
            className="size-4 accent-[var(--primary)]"
          />
          允许多选
        </label>
        <Button
          className="rounded-full"
          disabled={!canSubmit}
          onClick={() => mutation.mutate()}
        >
          <ChristmasArt art="candy-cane" size={28} delay={120} />
          提交申请
        </Button>
      </div>
    </div>
  );
};

const MyRequests = ({ items }: { items: PollRequestItem[] }) => {
  if (items.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="text-sm text-[#6F6F6F]">我的申请</h3>
      <ul className="mt-3 divide-y divide-black/10 border-y border-black/10">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <p className="text-sm text-black">{item.title}</p>
              <p className="mt-1 text-xs text-[#6F6F6F]">
                {item.options.length} 个选项 · 提交于 {formatDateTime(item.createdAt)}
                {item.reviewNote ? ` · 审核备注：${item.reviewNote}` : ''}
              </p>
            </div>
            <span className="text-xs text-[#6F6F6F]">
              {POLL_REQUEST_STATUS_LABELS[item.status]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const PollsPage = () => {
  const { user } = useAuth();
  const loggedIn = Boolean(user);

  const pollsQuery = useQuery({
    queryKey: ['polls'],
    queryFn: () => pollsApi.listPolls(),
  });

  const mineQuery = useQuery({
    queryKey: ['poll-requests-mine'],
    queryFn: () => pollsApi.listMyPollRequests(),
    enabled: loggedIn,
  });

  const polls = useMemo(() => pollsQuery.data?.items ?? [], [pollsQuery.data]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="Polls"
        title="投票"
        description="编辑部发起的投票都在这里；登录后可以投票，也可以申请发起自己的投票。"
      />

      {pollsQuery.isLoading ? (
        <div className="mt-6 space-y-4">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="border-b border-black/10 py-8">
              <Skeleton className="h-7 w-56" />
              <Skeleton className="mt-3 h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-4/5" />
              <Skeleton className="mt-4 h-10 w-full" />
            </div>
          ))}
        </div>
      ) : pollsQuery.isError ? (
        <div className="border-b border-black/10 py-8">
          <p className="text-sm text-[#6F6F6F]">
            {getApiErrorMessage(pollsQuery.error, '投票加载失败，请稍后重试')}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4 rounded-full"
            onClick={() => pollsQuery.refetch()}
          >
            <RefreshCw className="size-3.5" />
            重试
          </Button>
        </div>
      ) : polls.length === 0 ? (
        <div className="border-b border-black/10 py-12 text-center">
          <p className="font-display text-2xl font-normal">
            暂时没有投票，等第一场讨论开始。
          </p>
        </div>
      ) : (
        polls.map((poll) => <PollCard key={poll.id} poll={poll} />)
      )}

      <div className="mt-12">
        {loggedIn ? (
          <>
            <RequestForm />
            <MyRequests items={mineQuery.data?.items ?? []} />
          </>
        ) : (
          <p className="text-sm text-[#6F6F6F]">
            <Link to="/login" className="underline underline-offset-4">
              登录
            </Link>{' '}
            后可以申请发起投票。
          </p>
        )}
      </div>
    </div>
  );
};

export default PollsPage;
