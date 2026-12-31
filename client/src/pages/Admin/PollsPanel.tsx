import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import {
  POLL_REQUEST_STATUS_LABELS,
  type PollItem,
  type PollRequestItem,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const CreateForm = () => {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [multiple, setMultiple] = useState(false);
  const [maxChoices, setMaxChoices] = useState('2');
  const [closesAt, setClosesAt] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);

  const mutation = useMutation({
    mutationFn: () =>
      adminApi.createPoll({
        title: title.trim(),
        description: description.trim(),
        options: options.map((item) => item.trim()).filter(Boolean),
        multiple,
        maxChoices: multiple ? Number(maxChoices) || 2 : 1,
        closesAt: closesAt ? new Date(closesAt).toISOString() : null,
      }),
    onSuccess: () => {
      toast.success('投票已创建');
      setTitle('');
      setDescription('');
      setOptions(['', '']);
      setClosesAt('');
      setMultiple(false);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'polls'] });
      void queryClient.invalidateQueries({ queryKey: ['polls'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '创建失败')),
  });

  const validOptions = options.filter((item) => item.trim()).length;

  return (
    <section className="rounded-lg border border-black/10 p-5 sm:p-6">
      <h2 className="font-display text-xl text-black">
        新建投票
        <span className="en-label ml-2">New poll</span>
      </h2>
      <div className="mt-4 space-y-3">
        <Input
          value={title}
          maxLength={120}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="投票标题"
        />
        <Textarea
          value={description}
          maxLength={1000}
          rows={2}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="说明（可选）"
        />
        {options.map((option, index) => (
          <div key={index} className="flex items-center gap-2">
            <Input
              value={option}
              maxLength={120}
              onChange={(event) => {
                const next = [...options];
                next[index] = event.target.value;
                setOptions(next);
              }}
              placeholder={`选项 ${index + 1}`}
            />
            {options.length > 2 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="删除选项"
                onClick={() => setOptions(options.filter((_, i) => i !== index))}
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
        <div className="flex flex-wrap items-center gap-4 text-sm text-[#4A3B38]">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={multiple}
              onChange={(event) => setMultiple(event.target.checked)}
              className="size-4 accent-[var(--primary)]"
            />
            允许多选
          </label>
          {multiple ? (
            <label className="flex items-center gap-2">
              最多可选
              <Input
                value={maxChoices}
                onChange={(event) => setMaxChoices(event.target.value)}
                className="h-8 w-16"
                inputMode="numeric"
              />
              项
            </label>
          ) : null}
          <label className="flex items-center gap-2">
            截止时间
            <Input
              type="datetime-local"
              value={closesAt}
              onChange={(event) => setClosesAt(event.target.value)}
              className="h-8 w-52"
            />
          </label>
        </div>
        <Button
          className="rounded-full"
          disabled={
            title.trim().length === 0 || validOptions < 2 || mutation.isPending
          }
          onClick={() => mutation.mutate()}
        >
          创建投票
        </Button>
      </div>
    </section>
  );
};

const PollRow = ({ poll }: { poll: PollItem }) => {
  const queryClient = useQueryClient();
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'polls'] });
    void queryClient.invalidateQueries({ queryKey: ['polls'] });
  };
  const statusMutation = useMutation({
    mutationFn: (status: 'ongoing' | 'closed') =>
      adminApi.updatePoll(poll.id, { status }),
    onSuccess: () => {
      toast.success('状态已更新');
      refresh();
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '更新失败')),
  });
  const deleteMutation = useMutation({
    mutationFn: () => adminApi.deletePoll(poll.id),
    onSuccess: () => {
      toast.success('投票已删除');
      refresh();
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '删除失败')),
  });

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 border-b border-black/10 py-4">
      <div className="min-w-0">
        <p className="text-sm text-black">{poll.title}</p>
        <p className="mt-1 text-xs text-[#6F6F6F]">
          {poll.status === 'ongoing' ? '进行中' : '已结束'} ·{' '}
          {poll.options.length} 个选项 · {poll.voterCount} 人 / {poll.totalVotes} 票
          {poll.closesAt ? ` · 截止 ${formatDateTime(poll.closesAt)}` : ''}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          className="rounded-full"
          disabled={statusMutation.isPending}
          onClick={() =>
            statusMutation.mutate(poll.status === 'ongoing' ? 'closed' : 'ongoing')
          }
        >
          {poll.status === 'ongoing' ? '结束投票' : '重新开放'}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="rounded-full text-[var(--primary)]"
          disabled={deleteMutation.isPending}
          onClick={() => {
            if (window.confirm(`确认删除投票「${poll.title}」？投票记录会一起删除。`)) {
              deleteMutation.mutate();
            }
          }}
        >
          <Trash2 className="size-3.5" />
          删除
        </Button>
      </div>
    </li>
  );
};

const RequestRow = ({ request }: { request: PollRequestItem }) => {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const reviewMutation = useMutation({
    mutationFn: (approve: boolean) =>
      adminApi.reviewPollRequest(request.id, {
        approve,
        note: note.trim() || undefined,
      }),
    onSuccess: (_data, approve) => {
      toast.success(approve ? '已通过，投票已发布' : '已驳回');
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'polls'] });
      void queryClient.invalidateQueries({ queryKey: ['polls'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '审核失败')),
  });

  return (
    <li className="border-b border-black/10 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-black">{request.title}</p>
          <p className="mt-1 text-xs text-[#6F6F6F]">
            {request.applicantName || '未知用户'} ·{' '}
            {formatDateTime(request.createdAt)} ·{' '}
            {request.multiple ? '多选' : '单选'}
          </p>
        </div>
        <span
          className={cn(
            'text-xs',
            request.status === 'pending'
              ? 'text-[var(--primary)]'
              : 'text-[#6F6F6F]',
          )}
        >
          {POLL_REQUEST_STATUS_LABELS[request.status]}
        </span>
      </div>
      {request.description ? (
        <p className="mt-2 whitespace-pre-wrap text-xs text-[#4A3B38]">
          {request.description}
        </p>
      ) : null}
      <p className="mt-2 text-xs text-[#6F6F6F]">
        选项：{request.options.join(' / ') || '无'}
      </p>
      {request.status === 'pending' ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Input
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            placeholder="审核备注（可选）"
            className="h-8 w-56"
          />
          <Button
            size="sm"
            className="rounded-full"
            disabled={reviewMutation.isPending}
            onClick={() => reviewMutation.mutate(true)}
          >
            通过并发布
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={reviewMutation.isPending}
            onClick={() => reviewMutation.mutate(false)}
          >
            驳回
          </Button>
        </div>
      ) : request.reviewNote ? (
        <p className="mt-2 text-xs text-[#6F6F6F]">审核备注：{request.reviewNote}</p>
      ) : null}
    </li>
  );
};

export const PollsPanel = () => {
  const pollsQuery = useQuery({
    queryKey: ['admin', 'polls'],
    queryFn: () => adminApi.listPolls(),
  });
  const requestsQuery = useQuery({
    queryKey: ['admin', 'poll-requests'],
    queryFn: () => adminApi.listPollRequests(),
  });

  const polls = pollsQuery.data?.items ?? [];
  const requests = requestsQuery.data?.items ?? [];
  const pendingCount = requests.filter((item) => item.status === 'pending').length;

  return (
    <div className="space-y-10">
      <CreateForm />

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl text-black">
            投票列表
            <span className="en-label ml-2">Polls</span>
          </h2>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => pollsQuery.refetch()}
          >
            <RefreshCw className="size-3.5" />
            刷新
          </Button>
        </div>
        {pollsQuery.isLoading ? (
          <div className="mt-4 space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : polls.length === 0 ? (
          <p className="mt-4 text-sm text-[#6F6F6F]">还没有投票。</p>
        ) : (
          <ul className="mt-4 border-t border-black/10">
            {polls.map((poll) => (
              <PollRow key={poll.id} poll={poll} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display text-xl text-black">
          投票申请
          <span className="en-label ml-2">Requests</span>
          {pendingCount > 0 ? (
            <span className="ml-2 text-sm text-[var(--primary)]">
              {pendingCount} 条待审核
            </span>
          ) : null}
        </h2>
        {requestsQuery.isLoading ? (
          <Skeleton className="mt-4 h-16 w-full" />
        ) : requests.length === 0 ? (
          <p className="mt-4 text-sm text-[#6F6F6F]">暂时没有同学申请发起投票。</p>
        ) : (
          <ul className="mt-4 border-t border-black/10">
            {requests.map((request) => (
              <RequestRow key={request.id} request={request} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
