import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type {
  AnnouncementItem,
  CreateAnnouncementRequest,
  UpdateAnnouncementRequest,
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
import { Checkbox } from '@client/src/components/ui/checkbox';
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

const announcementSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, '请输入公告标题')
    .max(80, '标题最多 80 字'),
  content: z
    .string()
    .trim()
    .min(1, '请输入公告内容')
    .max(2000, '内容最多 2000 字'),
  pinned: z.boolean(),
});

type AnnouncementValues = z.input<typeof announcementSchema>;

const DEFAULT_VALUES: AnnouncementValues = {
  title: '',
  content: '',
  pinned: false,
};

interface UpdateAnnouncementInput {
  id: string;
  body: UpdateAnnouncementRequest;
  successMessage: string;
}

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

export const AnnouncementsPanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AnnouncementItem | null>(
    null,
  );

  const form = useForm<AnnouncementValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'announcements'],
    queryFn: () => adminApi.listAnnouncements(),
  });

  const handleUnauthorized = (mutationError: unknown): boolean => {
    if (getErrorStatus(mutationError) !== 401) return false;
    logout();
    navigate('/login?redirect=%2Fadmin');
    return true;
  };

  const invalidateRelated = (): void => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    queryClient.invalidateQueries({ queryKey: ['site-settings-public'] });
  };

  const createMutation = useMutation({
    mutationFn: (body: CreateAnnouncementRequest) =>
      adminApi.createAnnouncement(body),
    retry: false,
    onSuccess: () => {
      toast.success('公告已发布');
      invalidateRelated();
      form.reset(DEFAULT_VALUES);
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '发布公告失败，请稍后重试'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (input: UpdateAnnouncementInput) =>
      adminApi.updateAnnouncement(input.id, input.body),
    retry: false,
    onMutate: (input: UpdateAnnouncementInput) => {
      setUpdatingId(input.id);
    },
    onSuccess: (_updated, input) => {
      toast.success(input.successMessage);
      invalidateRelated();
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '操作失败，请稍后重试'));
    },
    onSettled: () => {
      setUpdatingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteAnnouncement(id),
    retry: false,
    onSuccess: () => {
      toast.success('公告已删除');
      setDeleteTarget(null);
      invalidateRelated();
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '删除公告失败，请稍后重试'));
    },
  });

  const onSubmit: SubmitHandler<AnnouncementValues> = (values) => {
    const request: CreateAnnouncementRequest = {
      title: values.title.trim(),
      content: values.content.trim(),
      pinned: values.pinned,
    };
    createMutation.mutate(request);
  };

  const items = data?.items ?? [];

  return (
    <div className="space-y-10">
      <section aria-labelledby="announcement-create-heading">
        <h2
          id="announcement-create-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          发布公告
        </h2>
        <p className="mt-2 text-sm text-[#6F6F6F]">
          公告会展示在首页公告区，可置顶与下线。
        </p>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-6 space-y-5"
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    标题{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="公告标题"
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
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    内容{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      placeholder="公告正文，可多行"
                      className="min-h-28 rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="pinned"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center gap-2 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(checked === true)
                      }
                    />
                  </FormControl>
                  <FormLabel className="cursor-pointer font-normal">
                    置顶公告
                  </FormLabel>
                </FormItem>
              )}
            />
            <div className="pt-1">
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {createMutation.isPending ? '发布中…' : '发布公告'}
              </Button>
            </div>
          </form>
        </Form>
      </section>

      <section aria-labelledby="announcement-list-heading">
        <h2
          id="announcement-list-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          公告列表
        </h2>

        <div className="mt-4 border-t border-black/10">
          {isLoading ? (
            <ul>
              {[0, 1, 2].map((row) => (
                <li key={row} className="border-b border-black/10 py-5">
                  <Skeleton className="h-6 w-1/2" />
                  <Skeleton className="mt-3 h-3 w-full" />
                  <Skeleton className="mt-2 h-3 w-2/3" />
                  <Skeleton className="mt-3 h-3 w-32" />
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="border-l-2 border-black py-6 pl-4">
              <p className="text-sm text-black">
                {getApiErrorMessage(error, '公告加载失败，请稍后重试')}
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
                还没有公告
              </p>
              <p className="mt-2 text-sm text-[#6F6F6F]">
                发布第一条公告后，会显示在首页公告区。
              </p>
            </div>
          ) : (
            <ul>
              {items.map((item: AnnouncementItem) => {
                const isPending = updatingId === item.id;
                return (
                  <li
                    key={item.id}
                    className="border-b border-black/10 py-5 transition-colors hover:bg-black/[0.02]"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          {item.pinned ? (
                            <span className="text-black">置顶</span>
                          ) : null}
                          {!item.active ? (
                            <span className="text-[#6F6F6F]">已下线</span>
                          ) : null}
                          {item.active && !item.pinned ? (
                            <span className="text-[#6F6F6F]">展示中</span>
                          ) : null}
                        </div>
                        <h3 className="font-display mt-2 text-xl leading-snug tracking-tight text-black">
                          {item.title}
                        </h3>
                        <p className="mt-2 line-clamp-3 text-sm leading-relaxed whitespace-pre-wrap text-[#6F6F6F]">
                          {item.content}
                        </p>
                        <p className="tnum mt-2 text-xs text-[#6F6F6F]">
                          创建于 {formatDateTime(item.createdAt)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                        <button
                          type="button"
                          disabled={isPending}
                          aria-label={`${item.pinned ? '取消置顶' : '置顶'}公告《${item.title}》`}
                          onClick={() =>
                            updateMutation.mutate({
                              id: item.id,
                              body: { pinned: !item.pinned },
                              successMessage: item.pinned
                                ? '已取消置顶'
                                : '公告已置顶',
                            })
                          }
                          className="whitespace-nowrap text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F] disabled:opacity-50"
                        >
                          {item.pinned ? '取消置顶' : '置顶'}
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          aria-label={`${item.active ? '下线' : '上线'}公告《${item.title}》`}
                          onClick={() =>
                            updateMutation.mutate({
                              id: item.id,
                              body: { active: !item.active },
                              successMessage: item.active
                                ? '公告已下线'
                                : '公告已上线',
                            })
                          }
                          className="whitespace-nowrap text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F] disabled:opacity-50"
                        >
                          {item.active ? '下线' : '上线'}
                        </button>
                        <button
                          type="button"
                          aria-label={`删除公告《${item.title}》`}
                          onClick={() => setDeleteTarget(item)}
                          className={cn(
                            'whitespace-nowrap text-black underline decoration-1 underline-offset-4',
                            'transition-colors hover:text-[#6F6F6F]',
                          )}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal">
              删除公告
            </AlertDialogTitle>
            <AlertDialogDescription>
              确定删除公告「{deleteTarget?.title}」吗？删除后不可恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black text-white"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
            >
              {deleteMutation.isPending ? '删除中…' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
