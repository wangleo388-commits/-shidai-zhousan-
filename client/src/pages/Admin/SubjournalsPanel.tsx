import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  CONTENT_STATUS_LABELS,
  type AdminUpdateSubjournalRequest,
  type ContentStatus,
  type SubjournalEditorItem,
  type SubjournalSummary,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/src/components/ui/alert-dialog';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const LOGIN_REDIRECT = '/login?redirect=%2Fadmin';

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

type StatusTabValue = ContentStatus | 'all';

interface StatusTab {
  value: StatusTabValue;
  label: string;
}

const STATUS_TABS: StatusTab[] = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
];

const rejectSchema = z.object({
  rejectReason: z
    .string()
    .trim()
    .min(1, '请填写驳回理由')
    .max(200, '驳回理由最多 200 字'),
});

type RejectValues = z.input<typeof rejectSchema>;

interface RejectDialogProps {
  subjournal: SubjournalSummary;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

const RejectDialog = ({
  subjournal,
  isPending,
  onCancel,
  onConfirm,
}: RejectDialogProps) => {
  const form = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { rejectReason: '' },
  });

  const onSubmit: SubmitHandler<RejectValues> = (values) => {
    onConfirm(values.rejectReason.trim());
  };

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <DialogContent className="rounded-lg shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-normal tracking-tight">
            驳回子刊申请
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            驳回《{subjournal.name}》的创建申请，并说明原因。
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="rejectReason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    驳回理由{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      maxLength={200}
                      placeholder="请填写驳回理由"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-black/15"
                disabled={isPending}
                onClick={onCancel}
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {isPending ? '提交中…' : '确认驳回'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

const editSchema = z.object({
  name: z.string().trim().min(1, '请填写子刊名称').max(30, '名称最多 30 字'),
  tagline: z.string().trim().min(1, '请填写子刊简介').max(80, '简介最多 80 字'),
  coverUrl: z
    .string()
    .trim()
    .max(500, '封面地址最多 500 字')
    .refine(
      (value) => value === '' || /^https?:\/\//i.test(value),
      '请输入 http(s) 开头的封面地址',
    ),
});

type EditValues = z.input<typeof editSchema>;

interface EditSubjournalDialogProps {
  subjournal: SubjournalSummary;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (body: AdminUpdateSubjournalRequest) => void;
}

const EditSubjournalDialog = ({
  subjournal,
  isPending,
  onCancel,
  onConfirm,
}: EditSubjournalDialogProps) => {
  const form = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: {
      name: subjournal.name,
      tagline: subjournal.tagline,
      coverUrl: subjournal.coverUrl,
    },
  });

  const onSubmit: SubmitHandler<EditValues> = (values) => {
    const body: AdminUpdateSubjournalRequest = {
      name: values.name.trim(),
      tagline: values.tagline.trim(),
      coverUrl: values.coverUrl.trim(),
    };
    onConfirm(body);
  };

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <DialogContent className="rounded-lg shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-normal tracking-tight">
            编辑子刊
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            修改子刊的名称、简介与封面地址。
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    子刊名称{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      maxLength={30}
                      autoComplete="off"
                      placeholder="1-30 字"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="tagline"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    子刊简介{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={2}
                      maxLength={80}
                      placeholder="1-80 字，一句话说明子刊内容"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="coverUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>封面地址</FormLabel>
                  <FormControl>
                    <Input
                      maxLength={500}
                      autoComplete="off"
                      placeholder="https://…（可选）"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-black/15"
                disabled={isPending}
                onClick={onCancel}
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {isPending ? '保存中…' : '保存修改'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export const SubjournalsPanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const isSuperAdmin = user?.role === 'admin';
  const [statusFilter, setStatusFilter] = useState<StatusTabValue>('all');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SubjournalSummary | null>(
    null,
  );
  const [editTarget, setEditTarget] = useState<SubjournalSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubjournalSummary | null>(
    null,
  );

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'subjournals', statusFilter],
    queryFn: () =>
      adminApi.listSubjournals(
        statusFilter === 'all' ? undefined : statusFilter,
      ),
  });

  const items = data?.items ?? [];

  useEffect(() => {
    if (getErrorStatus(error) === 401) {
      logout();
      navigate(LOGIN_REDIRECT);
    }
  }, [error, logout, navigate]);

  const invalidateSubjournals = (): void => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'subjournals'] });
    queryClient.invalidateQueries({ queryKey: ['subjournals'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
    queryClient.invalidateQueries({ queryKey: ['articles'] });
  };

  const reviewMutation = useMutation({
    mutationFn: (input: {
      id: string;
      approve: boolean;
      rejectReason?: string;
    }) =>
      adminApi.reviewSubjournal(input.id, {
        approve: input.approve,
        ...(input.rejectReason ? { rejectReason: input.rejectReason } : {}),
      }),
    retry: false,
    onMutate: (input: {
      id: string;
      approve: boolean;
      rejectReason?: string;
    }) => {
      setPendingId(input.id);
    },
    onSuccess: (_result, input) => {
      toast.success(input.approve ? '子刊已通过' : '子刊已驳回');
      setRejectTarget(null);
      invalidateSubjournals();
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(LOGIN_REDIRECT);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '操作失败，请稍后重试'));
    },
    onSettled: () => {
      setPendingId(null);
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: {
      id: string;
      body: AdminUpdateSubjournalRequest;
      successMessage: string;
    }) => adminApi.updateSubjournal(input.id, input.body),
    retry: false,
    onMutate: (input: {
      id: string;
      body: AdminUpdateSubjournalRequest;
      successMessage: string;
    }) => {
      setPendingId(input.id);
    },
    onSuccess: (_result, input) => {
      toast.success(input.successMessage);
      setEditTarget(null);
      invalidateSubjournals();
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(LOGIN_REDIRECT);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '操作失败，请稍后重试'));
    },
    onSettled: () => {
      setPendingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteSubjournal(id),
    retry: false,
    onMutate: (id: string) => {
      setPendingId(id);
    },
    onSuccess: () => {
      toast.success('子刊已删除');
      setDeleteTarget(null);
      invalidateSubjournals();
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(LOGIN_REDIRECT);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '删除子刊失败，请稍后重试'));
    },
    onSettled: () => {
      setPendingId(null);
    },
  });

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-normal tracking-tight text-black">
          {isSuperAdmin ? '子刊管理' : '子刊审核'}
        </h2>
        {!isLoading && !isError ? (
          <span className="tnum text-xs text-[#6F6F6F]">共 {items.length} 本</span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[#6F6F6F]">
        {isSuperAdmin
          ? '审核子刊申请，或编辑已创建子刊的名称、简介与封面，并管理启停与删除。'
          : '审核子刊申请，通过或驳回并填写理由；编辑与删除仅超级管理员可操作。'}
      </p>

      <div
        className="mt-6 flex flex-wrap gap-5 border-b border-black/10"
        role="group"
        aria-label="按状态筛选子刊"
      >
        {STATUS_TABS.map((tab: StatusTab) => {
          const selected = statusFilter === tab.value;
          return (
            <button
              key={tab.value}
              type="button"
              aria-pressed={selected}
              onClick={() => setStatusFilter(tab.value)}
              className={cn(
                '-mb-px border-b-2 pb-2.5 text-sm whitespace-nowrap transition-colors',
                selected
                  ? 'border-black text-black'
                  : 'border-transparent text-[#6F6F6F] hover:text-black',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 border-t border-black/10">
        {isLoading ? (
          <ul>
            {Array.from({ length: 4 }).map((_, index) => (
              <li key={index} className="border-b border-black/10 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-6 w-48" />
                    <Skeleton className="mt-3 h-3 w-2/3" />
                    <Skeleton className="mt-3 h-3 w-56" />
                  </div>
                  <Skeleton className="h-7 w-40 rounded-full" />
                </div>
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="border-l-2 border-black py-6 pl-4">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '子刊加载失败，请稍后重试')}
            </p>
            <Button
              type="button"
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
              暂无子刊
            </p>
            <p className="mt-2 text-sm text-[#6F6F6F]">
              同学申请创建子刊后会出现在这里。
            </p>
          </div>
        ) : (
          <ul>
            {items.map((item: SubjournalSummary) => {
              const isPending = pendingId === item.id;
              const dotColor = item.themeColor || '#000000';
              const editorNames =
                item.editors
                  .map((editor: SubjournalEditorItem) => editor.displayName)
                  .join('、') || item.ownerName;
              const canOpen = item.status === 'approved' && item.isActive;
              return (
                <li
                  key={item.id}
                  className="border-b border-black/10 py-5 transition-colors hover:bg-black/[0.02]"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span
                          aria-hidden="true"
                          className="inline-block size-2 rounded-full"
                          style={{ backgroundColor: dotColor }}
                        />
                        {canOpen ? (
                          <Link
                            to={`/subjournals/${item.id}`}
                            className="font-display text-xl leading-snug tracking-tight text-black transition-colors hover:text-[#6F6F6F]"
                          >
                            {item.name}
                          </Link>
                        ) : (
                          <span className="font-display text-xl leading-snug tracking-tight text-black">
                            {item.name}
                          </span>
                        )}
                        <span
                          className={cn(
                            'text-xs',
                            item.status === 'pending'
                              ? 'font-medium text-black'
                              : 'text-[#6F6F6F]',
                          )}
                        >
                          {CONTENT_STATUS_LABELS[item.status]}
                        </span>
                        {!item.isActive ? (
                          <span className="text-xs text-[#6F6F6F]">已停用</span>
                        ) : null}
                      </div>
                      {item.tagline ? (
                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#6F6F6F]">
                          {item.tagline}
                        </p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                        <span>主理人 {item.ownerName}</span>
                        <span aria-hidden="true">·</span>
                        <span>主编 {editorNames}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">{item.articleCount} 篇文章</span>
                        {item.coverUrl ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="break-all">
                              封面 {item.coverUrl}
                            </span>
                          </>
                        ) : null}
                      </div>
                      {item.status === 'rejected' && item.rejectReason ? (
                        <p className="mt-2 text-xs text-[#6F6F6F]">
                          驳回理由：{item.rejectReason}
                        </p>
                      ) : null}
                      {item.reviewedByName || item.reviewedAt ? (
                        <p className="tnum mt-1.5 text-xs text-[#6F6F6F]">
                          审核人 {item.reviewedByName || '—'} ·{' '}
                          {item.reviewedAt
                            ? formatDateTime(item.reviewedAt)
                            : '—'}{' '}
                          {CONTENT_STATUS_LABELS[item.status]}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {item.status === 'pending' ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            aria-label={`通过子刊《${item.name}》`}
                            className="rounded-full bg-black px-4 py-1.5 text-xs text-white transition-transform hover:scale-[1.03]"
                            disabled={isPending}
                            onClick={() =>
                              reviewMutation.mutate({
                                id: item.id,
                                approve: true,
                              })
                            }
                          >
                            {isPending ? '处理中…' : '通过'}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`驳回子刊《${item.name}》`}
                            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                            disabled={isPending}
                            onClick={() => setRejectTarget(item)}
                          >
                            驳回
                          </Button>
                        </>
                      ) : isSuperAdmin ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`编辑子刊《${item.name}》`}
                            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                            disabled={isPending}
                            onClick={() => setEditTarget(item)}
                          >
                            编辑
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`${item.isActive ? '停用' : '启用'}子刊《${item.name}》`}
                            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                            disabled={isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                id: item.id,
                                body: { isActive: !item.isActive },
                                successMessage: item.isActive
                                  ? '子刊已停用'
                                  : '子刊已启用',
                              })
                            }
                          >
                            {item.isActive ? '停用' : '启用'}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`删除子刊《${item.name}》`}
                            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                            disabled={isPending}
                            onClick={() => setDeleteTarget(item)}
                          >
                            删除
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {rejectTarget ? (
        <RejectDialog
          subjournal={rejectTarget}
          isPending={reviewMutation.isPending}
          onCancel={() => setRejectTarget(null)}
          onConfirm={(reason) =>
            reviewMutation.mutate({
              id: rejectTarget.id,
              approve: false,
              rejectReason: reason,
            })
          }
        />
      ) : null}

      {editTarget ? (
        <EditSubjournalDialog
          subjournal={editTarget}
          isPending={updateMutation.isPending}
          onCancel={() => setEditTarget(null)}
          onConfirm={(body) =>
            updateMutation.mutate({
              id: editTarget.id,
              body,
              successMessage: '子刊信息已更新',
            })
          }
        />
      ) : null}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal tracking-tight">
              删除子刊
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
              {deleteTarget
                ? `删除《${deleteTarget.name}》将同时删除该子刊下的所有文章（共 ${deleteTarget.articleCount} 篇），且无法恢复。`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
