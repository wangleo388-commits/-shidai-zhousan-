import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import dayjs from 'dayjs';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type {
  CreateInviteCodeRequest,
  InviteCodeItem,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Calendar } from '@client/src/components/ui/calendar';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@client/src/components/ui/popover';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const inviteCodeSchema = z.object({
  maxUses: z
    .string()
    .trim()
    .refine((text) => {
      const value = Number(text);
      return (
        /^\d+$/.test(text) &&
        Number.isInteger(value) &&
        value >= 1 &&
        value <= 1000
      );
    }, '请输入 1-1000 的整数'),
  note: z.string().trim().max(100, '备注最多 100 字'),
  expiresAt: z.date().nullable(),
});

type InviteCodeValues = z.input<typeof inviteCodeSchema>;

const DEFAULT_VALUES: InviteCodeValues = {
  maxUses: '1',
  note: '',
  expiresAt: null,
};

type InviteStatus = 'active' | 'inactive' | 'expired' | 'used-up';

const INVITE_STATUS_LABELS: Record<InviteStatus, string> = {
  active: '有效',
  inactive: '已停用',
  expired: '已过期',
  'used-up': '已用完',
};

const getInviteStatus = (item: InviteCodeItem): InviteStatus => {
  if (!item.active) return 'inactive';
  if (item.expired) return 'expired';
  if (item.usedCount >= item.maxUses) return 'used-up';
  return 'active';
};

interface HttpErrorShape {
  response?: { status?: number };
}

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  const shape = error as HttpErrorShape;
  return typeof shape.response?.status === 'number'
    ? shape.response.status
    : undefined;
};

export const InviteCodesPanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const form = useForm<InviteCodeValues>({
    resolver: zodResolver(inviteCodeSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'invite-codes'],
    queryFn: () => adminApi.listInviteCodes(),
  });

  const handleUnauthorized = (mutationError: unknown): boolean => {
    if (getErrorStatus(mutationError) !== 401) return false;
    logout();
    navigate('/login?redirect=%2Fadmin');
    return true;
  };

  const createMutation = useMutation({
    mutationFn: (body: CreateInviteCodeRequest) =>
      adminApi.createInviteCode(body),
    retry: false,
    onSuccess: (created) => {
      toast.success(`邀请码已生成：${created.code}`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'invite-codes'] });
      form.reset(DEFAULT_VALUES);
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(
        getApiErrorMessage(mutationError, '生成邀请码失败，请稍后重试'),
      );
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (input: { id: string; active: boolean }) =>
      adminApi.updateInviteCode(input.id, { active: input.active }),
    retry: false,
    onMutate: (input: { id: string; active: boolean }) => {
      setUpdatingId(input.id);
    },
    onSuccess: (updated) => {
      toast.success(updated.active ? '邀请码已启用' : '邀请码已停用');
      queryClient.invalidateQueries({ queryKey: ['admin', 'invite-codes'] });
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '操作失败，请稍后重试'));
    },
    onSettled: () => {
      setUpdatingId(null);
    },
  });

  const onSubmit: SubmitHandler<InviteCodeValues> = (values) => {
    const note = values.note.trim();
    const request: CreateInviteCodeRequest = {
      maxUses: Number(values.maxUses),
      ...(note ? { note } : {}),
      ...(values.expiresAt
        ? { expiresAt: dayjs(values.expiresAt).endOf('day').toISOString() }
        : {}),
    };
    createMutation.mutate(request);
  };

  const items = data?.items ?? [];

  return (
    <div className="space-y-10">
      <section aria-labelledby="invite-create-heading">
        <h2
          id="invite-create-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          生成邀请码
        </h2>
        <p className="mt-2 text-sm text-[#6F6F6F]">
          同学注册时需要填写邀请码，可限制使用次数与有效期。
        </p>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-6 space-y-5"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="maxUses"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      可用次数{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="1"
                        className="tnum rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="note"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>备注</FormLabel>
                    <FormControl>
                      <Input
                        maxLength={100}
                        autoComplete="off"
                        placeholder="例如：春季班同学（可选）"
                        className="rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="expiresAt"
              render={({ field }) => (
                <FormItem className="sm:w-72">
                  <FormLabel>有效期</FormLabel>
                  <div className="flex items-center gap-3">
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full justify-start rounded-lg border-black/15 bg-white font-normal"
                          >
                            <span className="tnum">
                              {field.value
                                ? dayjs(field.value).format('YYYY-MM-DD')
                                : '永不过期'}
                            </span>
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto rounded-lg p-0 shadow-none"
                        align="start"
                      >
                        <Calendar
                          mode="single"
                          selected={field.value ?? undefined}
                          onSelect={(date) => field.onChange(date ?? null)}
                        />
                      </PopoverContent>
                    </Popover>
                    {field.value ? (
                      <button
                        type="button"
                        onClick={() => field.onChange(null)}
                        aria-label="清除有效期"
                        className="shrink-0 text-xs text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black"
                      >
                        清除
                      </button>
                    ) : null}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="pt-1">
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {createMutation.isPending ? '生成中…' : '生成邀请码'}
              </Button>
            </div>
          </form>
        </Form>
      </section>

      <section aria-labelledby="invite-list-heading">
        <h2
          id="invite-list-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          邀请码列表
        </h2>

        <div className="mt-4 border-t border-black/10">
          {isLoading ? (
            <ul>
              {[0, 1, 2, 3].map((row) => (
                <li key={row} className="border-b border-black/10 py-5">
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="mt-3 h-3 w-64" />
                  <Skeleton className="mt-2 h-3 w-32" />
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="border-l-2 border-black py-6 pl-4">
              <p className="text-sm text-black">
                {getApiErrorMessage(error, '邀请码加载失败，请稍后重试')}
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
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-black/15 px-6 py-14 text-center">
              <p className="font-display text-xl tracking-tight text-black">
                还没有邀请码
              </p>
              <p className="mt-2 text-sm text-[#6F6F6F]">
                生成第一个邀请码，发给要加入的同学。
              </p>
            </div>
          ) : (
            <ul>
              {items.map((item) => {
                const status = getInviteStatus(item);
                const isUpdating = updatingId === item.id;
                return (
                  <li
                    key={item.id}
                    className="flex flex-col gap-3 border-b border-black/10 py-5 transition-colors hover:bg-black/[0.02] sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="tnum text-lg font-medium tracking-wide text-black">
                          {item.code}
                        </span>
                        <span
                          className={cn(
                            'text-xs',
                            status === 'active'
                              ? 'text-black'
                              : 'text-[#6F6F6F]',
                          )}
                        >
                          {INVITE_STATUS_LABELS[status]}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                        <span className="tnum">
                          已用 {item.usedCount} / {item.maxUses} 次
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          {item.expiresAt
                            ? `有效期至 ${formatDateTime(item.expiresAt)}`
                            : '永不过期'}
                        </span>
                        {item.note ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="break-words">{item.note}</span>
                          </>
                        ) : null}
                      </div>
                      <p className="tnum mt-2 text-xs text-[#6F6F6F]">
                        创建于 {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toggleMutation.mutate({
                          id: item.id,
                          active: !item.active,
                        })
                      }
                      disabled={isUpdating}
                      aria-label={`${item.active ? '停用' : '启用'}邀请码 ${item.code}`}
                      className="self-start whitespace-nowrap text-xs text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F] disabled:opacity-50"
                    >
                      {isUpdating
                        ? '处理中…'
                        : item.active
                          ? '停用'
                          : '启用'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
