import { Check } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import type {
  CreateSubjournalRequest,
  PublicPenNameItem,
} from '@shared/api.interface';
import { penNamesApi, subjournalsApi } from '@client/src/api';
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
  FormDescription,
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
import { cn } from '@/lib/utils';

const createSubjournalSchema = z.object({
  name: z.string().trim().min(1, '请输入刊名').max(30, '刊名最多 30 个字'),
  tagline: z
    .string()
    .trim()
    .min(1, '请输入一句话简介')
    .max(60, '简介最多 60 个字'),
  editorPenNameIds: z.array(z.string()),
});

type CreateSubjournalValues = z.infer<typeof createSubjournalSchema>;

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
};

interface CreateSubjournalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CreateSubjournalDialog = ({
  open,
  onOpenChange,
}: CreateSubjournalDialogProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { logout } = useAuth();

  const form = useForm<CreateSubjournalValues>({
    resolver: zodResolver(createSubjournalSchema),
    defaultValues: {
      name: '',
      tagline: '',
      editorPenNameIds: [],
    },
  });

  const penNamesQuery = useQuery({
    queryKey: ['public-pen-names'],
    queryFn: () => penNamesApi.listPublicPenNames(),
    enabled: open,
  });

  const penNames: PublicPenNameItem[] = penNamesQuery.data?.items ?? [];

  const mutation = useMutation({
    mutationFn: (request: CreateSubjournalRequest) =>
      subjournalsApi.createSubjournal(request),
    retry: false,
    onSuccess: (created) => {
      toast.success('已提交子刊申请，等待管理员审核');
      queryClient.invalidateQueries({ queryKey: ['subjournals'] });
      queryClient.invalidateQueries({ queryKey: ['my-subjournals'] });
      form.reset();
      onOpenChange(false);
      navigate(`/subjournals/${created.id}`);
    },
    onError: (error: unknown) => {
      if (getErrorStatus(error) === 401) {
        logout();
        form.reset();
        onOpenChange(false);
        navigate('/login?redirect=%2Fsubjournals');
        return;
      }
      toast.error(getApiErrorMessage(error, '提交子刊申请失败，请稍后重试'));
    },
  });

  const handleOpenChange = (next: boolean) => {
    if (!next && !mutation.isPending) {
      form.reset();
    }
    onOpenChange(next);
  };

  const onSubmit: SubmitHandler<CreateSubjournalValues> = (values) => {
    const request: CreateSubjournalRequest = {
      name: values.name.trim(),
      tagline: values.tagline.trim(),
      editorPenNameIds: values.editorPenNameIds,
    };
    mutation.mutate(request);
  };

  const submitting = mutation.isPending || form.formState.isSubmitting;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-lg border-black/10 bg-white shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-normal tracking-tight text-black">
            申请创建子刊
          </DialogTitle>
          <DialogDescription className="text-sm text-[#6F6F6F]">
            写下子刊的刊名与一句话简介，提交后由管理员审核，通过后会出现在子刊列表。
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
                    刊名{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="例如：夜读"
                      maxLength={30}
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
                    一句话简介{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="用一句话介绍这个子刊的栏目主题"
                      maxLength={60}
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
              name="editorPenNameIds"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>主编笔名（可选）</FormLabel>
                  <FormDescription className="text-xs text-[#6F6F6F]">
                    申请人自动成为主编，可再添加其他笔名担任主编
                  </FormDescription>
                  <FormControl>
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {penNamesQuery.isLoading ? (
                        <div className="space-y-2">
                          {Array.from({ length: 3 }).map((_, index) => (
                            <Skeleton
                              key={index}
                              className="h-10 w-full rounded-lg"
                            />
                          ))}
                        </div>
                      ) : penNamesQuery.isError ? (
                        <div className="flex flex-wrap items-center gap-3">
                          <p className="text-xs text-[#6F6F6F]">
                            {getApiErrorMessage(
                              penNamesQuery.error,
                              '笔名加载失败，请稍后重试',
                            )}
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-full border-black/15 text-black"
                            onClick={() => penNamesQuery.refetch()}
                          >
                            重试
                          </Button>
                        </div>
                      ) : penNames.length === 0 ? (
                        <p className="text-xs text-[#6F6F6F]">
                          暂无其他笔名可选
                        </p>
                      ) : (
                        penNames.map((penName) => {
                          const selected = field.value.includes(penName.id);
                          return (
                            <button
                              key={penName.id}
                              type="button"
                              role="checkbox"
                              aria-checked={selected}
                              aria-label={`选择主编笔名 ${penName.name}（${penName.ownerNickname}）`}
                              onClick={() => {
                                const next = selected
                                  ? field.value.filter(
                                      (id) => id !== penName.id,
                                    )
                                  : [...field.value, penName.id];
                                field.onChange(next);
                              }}
                              className={cn(
                                'flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors',
                                selected
                                  ? 'border-black bg-black text-white'
                                  : 'border-black/15 text-black hover:bg-black/[0.02]',
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className={cn(
                                    'inline-flex size-4 shrink-0 items-center justify-center rounded-[4px] border',
                                    selected
                                      ? 'border-white bg-white text-black'
                                      : 'border-black/20',
                                  )}
                                >
                                  {selected ? (
                                    <Check
                                      className="size-3"
                                      strokeWidth={1.5}
                                    />
                                  ) : null}
                                </span>
                                <span className="truncate font-medium">
                                  {penName.name}
                                </span>
                              </span>
                              <span
                                className={cn(
                                  'shrink-0 text-xs',
                                  selected
                                    ? 'text-white/70'
                                    : 'text-[#6F6F6F]',
                                )}
                              >
                                {penName.ownerNickname}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => handleOpenChange(false)}
                className="rounded-full border-black/15 text-black"
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {submitting ? '提交中…' : '提交申请'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
