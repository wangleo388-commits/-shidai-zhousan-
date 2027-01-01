import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { toast } from 'sonner';
import { RefreshCw } from 'lucide-react';
import {
  MAX_PEN_NAMES,
  type PenNameItem,
} from '@shared/api.interface';
import { penNamesApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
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
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { cn } from '@/lib/utils';

const penNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, '请输入笔名')
    .max(20, '笔名最多 20 个字符'),
});

type PenNameValues = z.infer<typeof penNameSchema>;

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
};

const PenNamesSkeleton = () => (
  <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
    <div className="border-b border-black/10 pb-8">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-4 h-10 w-48" />
      <Skeleton className="mt-4 h-4 w-80" />
    </div>
    <div className="mt-8 flex flex-wrap items-start gap-3">
      <Skeleton className="h-10 min-w-[220px] flex-1" />
      <Skeleton className="h-9 w-24 rounded-full" />
    </div>
    <div className="mt-8">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="border-b border-black/10 py-6">
          <Skeleton className="h-7 w-32" />
          <Skeleton className="mt-2 h-3 w-20" />
        </div>
      ))}
    </div>
  </div>
);

interface RenamePenNameDialogProps {
  penName: PenNameItem | null;
  onClose: () => void;
}

const RenamePenNameDialog = ({
  penName,
  onClose,
}: RenamePenNameDialogProps) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const form = useForm<PenNameValues>({
    resolver: zodResolver(penNameSchema),
    defaultValues: { name: '' },
  });
  const { reset: resetForm } = form;

  useEffect(() => {
    if (penName) {
      resetForm({ name: penName.name });
    }
  }, [penName, resetForm]);

  const mutation = useMutation({
    mutationFn: (input: { id: string; name: string }) =>
      penNamesApi.updatePenName(input.id, { name: input.name }),
    retry: false,
    onSuccess: () => {
      toast.success('笔名已修改');
      queryClient.invalidateQueries({ queryKey: ['my-pen-names'] });
      queryClient.invalidateQueries({ queryKey: ['pen-names-public'] });
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      onClose();
    },
    onError: (error: unknown) => {
      if (getErrorStatus(error) === 401) {
        logout();
        navigate('/login?redirect=%2Fpen-names', { replace: true });
        return;
      }
      toast.error(getApiErrorMessage(error, '修改笔名失败，请稍后重试'));
    },
  });

  const onSubmit: SubmitHandler<PenNameValues> = (values) => {
    if (!penName) return;
    mutation.mutate({ id: penName.id, name: values.name.trim() });
  };

  return (
    <Dialog
      open={Boolean(penName)}
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose();
      }}
    >
      <DialogContent className="rounded-lg border-black/10 bg-white shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal tracking-tight">
            修改笔名
          </DialogTitle>
          <DialogDescription className="text-sm text-[#6F6F6F]">
            改名后会同步更新已发表文章与子刊上的署名。
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-5"
          >
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    笔名{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="1-20 个字"
                      maxLength={20}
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
                onClick={onClose}
                disabled={mutation.isPending}
              >
                取消
              </Button>
              <Button
                type="submit"
                className="rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
                disabled={mutation.isPending}
              >
                {mutation.isPending ? '保存中…' : '保存'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

const PenNamesPage = () => {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [renameTarget, setRenameTarget] = useState<PenNameItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PenNameItem | null>(null);
  const [migrateToId, setMigrateToId] = useState<string>('');

  const isCreator = user?.accountType === 'creator';

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-pen-names'],
    queryFn: () => penNamesApi.listMyPenNames(),
    enabled: Boolean(user && isCreator),
  });

  const addForm = useForm<PenNameValues>({
    resolver: zodResolver(penNameSchema),
    defaultValues: { name: '' },
  });

  const addMutation = useMutation({
    mutationFn: (name: string) => penNamesApi.createPenName({ name }),
    retry: false,
    onSuccess: () => {
      toast.success('笔名已添加');
      addForm.reset({ name: '' });
      queryClient.invalidateQueries({ queryKey: ['my-pen-names'] });
      queryClient.invalidateQueries({ queryKey: ['pen-names-public'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate('/login?redirect=%2Fpen-names', { replace: true });
        return;
      }
      toast.error(
        getApiErrorMessage(mutationError, '添加笔名失败，请稍后重试'),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (input: { id: string; migrateToPenNameId?: string }) =>
      penNamesApi.deletePenName(
        input.id,
        input.migrateToPenNameId
          ? { migrateToPenNameId: input.migrateToPenNameId }
          : {},
      ),
    retry: false,
    onSuccess: () => {
      toast.success('笔名已删除');
      queryClient.invalidateQueries({ queryKey: ['my-pen-names'] });
      queryClient.invalidateQueries({ queryKey: ['pen-names-public'] });
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      setDeleteTarget(null);
      setMigrateToId('');
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate('/login?redirect=%2Fpen-names', { replace: true });
        return;
      }
      toast.error(
        getApiErrorMessage(mutationError, '删除笔名失败，请稍后重试'),
      );
    },
  });

  if (loading) {
    return <PenNamesSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login?redirect=%2Fpen-names" replace />;
  }

  if (user.accountType !== 'creator') {
    return (
      <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
        <PageHeader kicker="Pen names" title="我的笔名" />
        <div className="mt-10 border-y border-black/10 py-10">
          <h2 className="font-display text-2xl font-normal tracking-tight">
            浏览账户没有笔名
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6F6F6F]">
            笔名是创作账户的署名。如需投稿，请使用创作账户注册。
          </p>
          <Button
            asChild
            className="mt-6 rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
          >
            <Link to="/">返回首页</Link>
          </Button>
        </div>
      </div>
    );
  }

  const items: PenNameItem[] = data?.items ?? [];
  const reachedLimit = items.length >= MAX_PEN_NAMES;
  const otherPenNames = deleteTarget
    ? items.filter((item) => item.id !== deleteTarget.id)
    : [];
  const addSubmitting =
    addMutation.isPending || addForm.formState.isSubmitting;

  const onAddSubmit: SubmitHandler<PenNameValues> = (values) => {
    addMutation.mutate(values.name.trim());
  };

  const openDelete = (item: PenNameItem) => {
    setDeleteTarget(item);
    const others = items.filter((candidate) => candidate.id !== item.id);
    setMigrateToId(item.articleCount > 0 ? (others[0]?.id ?? '') : '');
  };

  const closeMigrationDialog = () => {
    if (deleteMutation.isPending) return;
    setDeleteTarget(null);
    setMigrateToId('');
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="Pen names"
        title="我的笔名"
        description="每个创作账户最多 3 个笔名；发表文章时必须选择一个笔名作为署名。笔名全站唯一。"
      />

      <div className="mt-8">
        <Form {...addForm}>
          <form
            noValidate
            onSubmit={addForm.handleSubmit(onAddSubmit)}
            className="flex flex-wrap items-start gap-3"
          >
            <FormField
              control={addForm.control}
              name="name"
              render={({ field }) => (
                <FormItem className="min-w-[220px] flex-1">
                  <FormLabel>
                    笔名{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="1-20 个字"
                      maxLength={20}
                      disabled={reachedLimit}
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="pt-[22px]">
              <Button
                type="submit"
                className="rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
                disabled={reachedLimit || addSubmitting}
              >
                {addSubmitting ? '添加中…' : '添加笔名'}
              </Button>
            </div>
          </form>
        </Form>
        {reachedLimit ? (
          <p className="mt-3 text-sm text-[#6F6F6F]">已达到 3 个笔名上限</p>
        ) : null}
      </div>

      <section className="mt-8 border-t border-black/10" aria-label="笔名列表">
        {isLoading ? (
          <div>
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="border-b border-black/10 py-6">
                <Skeleton className="h-7 w-32" />
                <Skeleton className="mt-2 h-3 w-20" />
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="py-10">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '笔名加载失败，请稍后重试')}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4 rounded-full"
              onClick={() => refetch()}
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-display text-2xl font-normal">
              还没有笔名，先添加第一个吧。
            </p>
          </div>
        ) : (
          items.map((item: PenNameItem) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 border-b border-black/10 py-6 transition-colors hover:bg-black/[0.02]"
            >
              <div>
                <p className="font-display text-2xl font-normal tracking-tight text-black">
                  {item.name}
                </p>
                <p className="tnum mt-1 text-xs text-[#6F6F6F]">
                  {item.articleCount} 篇文章
                </p>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <button
                  type="button"
                  onClick={() => setRenameTarget(item)}
                  className="text-black underline decoration-1 underline-offset-4 transition-colors hover:decoration-2"
                >
                  改名
                </button>
                <button
                  type="button"
                  onClick={() => openDelete(item)}
                  disabled={deleteMutation.isPending}
                  className="text-[#6F6F6F] transition-colors hover:text-black disabled:opacity-40"
                >
                  删除
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      <RenamePenNameDialog
        penName={renameTarget}
        onClose={() => setRenameTarget(null)}
      />

      <AlertDialog
        open={Boolean(deleteTarget && deleteTarget.articleCount === 0)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg border-black/10 bg-white shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl font-normal tracking-tight">
              删除笔名「{deleteTarget?.name}」？
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-[#6F6F6F]">
              该笔名下没有文章，删除后无法恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full">取消</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black text-white"
              disabled={deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget) {
                  deleteMutation.mutate({ id: deleteTarget.id });
                }
              }}
            >
              确认删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog
        open={Boolean(deleteTarget && deleteTarget.articleCount > 0)}
        onOpenChange={(open) => {
          if (!open) closeMigrationDialog();
        }}
      >
        <DialogContent className="rounded-lg border-black/10 bg-white shadow-none">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-normal tracking-tight">
              删除笔名「{deleteTarget?.name}」
            </DialogTitle>
            <DialogDescription className="text-sm text-[#6F6F6F]">
              该笔名下有 {deleteTarget?.articleCount ?? 0}{' '}
              篇文章，请选择一个自己的其他笔名迁移文章后再删除。
            </DialogDescription>
          </DialogHeader>
          {otherPenNames.length === 0 ? (
            <p className="text-sm leading-relaxed text-[#6F6F6F]">
              你还没有其他笔名，请先添加一个笔名，再回来迁移并删除。
            </p>
          ) : (
            <div
              role="radiogroup"
              aria-label="迁移目标笔名"
              className="flex flex-wrap gap-2"
            >
              {otherPenNames.map((item: PenNameItem) => {
                const checked = migrateToId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => setMigrateToId(item.id)}
                    className={cn(
                      'inline-flex items-center rounded-full border px-4 py-2 text-sm transition-colors',
                      checked
                        ? 'border-black bg-black text-white'
                        : 'border-black/15 text-[#6F6F6F] hover:border-black/40 hover:text-black',
                    )}
                  >
                    {item.name}
                  </button>
                );
              })}
            </div>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full border-black/15"
              onClick={closeMigrationDialog}
              disabled={deleteMutation.isPending}
            >
              取消
            </Button>
            <Button
              type="button"
              className="rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
              disabled={!migrateToId || deleteMutation.isPending}
              onClick={() => {
                if (deleteTarget && migrateToId) {
                  deleteMutation.mutate({
                    id: deleteTarget.id,
                    migrateToPenNameId: migrateToId,
                  });
                }
              }}
            >
              {deleteMutation.isPending ? '删除中…' : '迁移并删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PenNamesPage;
