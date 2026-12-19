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
  type AdminArticleQuery,
  type ArticleSummary,
  type ContentStatus,
} from '@shared/api.interface';
import { adminApi, articlesApi } from '@client/src/api';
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
import { Image } from '@client/src/components/ui/image';
import { Input } from '@client/src/components/ui/input';
import { Markdown } from '@client/src/components/ui/markdown';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime, formatShortDate } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;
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

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  label: string;
}

const Pagination = ({ page, totalPages, onChange, label }: PaginationProps) => (
  <nav className="mt-8 flex items-center justify-center gap-3" aria-label={label}>
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="rounded-full border-black/15 px-4 py-1.5 text-xs"
      disabled={page <= 1}
      onClick={() => onChange(page - 1)}
    >
      上一页
    </Button>
    <span className="tnum text-xs text-[#6F6F6F]">
      第 {page} / {totalPages} 页
    </span>
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="rounded-full border-black/15 px-4 py-1.5 text-xs"
      disabled={page >= totalPages}
      onClick={() => onChange(page + 1)}
    >
      下一页
    </Button>
  </nav>
);

type StatusTabValue = ContentStatus | 'all';

interface StatusTab {
  value: StatusTabValue;
  label: string;
}

const STATUS_TABS: StatusTab[] = [
  { value: 'pending', label: '待审核' },
  { value: 'approved', label: '已通过' },
  { value: 'rejected', label: '已驳回' },
  { value: 'all', label: '全部' },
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
  article: ArticleSummary;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

const RejectDialog = ({
  article,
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
            驳回文章
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            驳回《{article.title}》后，作者可修改并重新提交审核。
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
                      placeholder="请写明需要修改的地方，便于作者修改后重新提交"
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

interface ArticlePreviewDialogProps {
  articleId: string;
  open: boolean;
  onClose: () => void;
}

const ArticlePreviewDialog = ({
  articleId,
  open,
  onClose,
}: ArticlePreviewDialogProps) => {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-article-preview', articleId],
    queryFn: () => articlesApi.getArticle(articleId),
    enabled: open && Boolean(articleId),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className="max-w-3xl rounded-lg shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-normal tracking-tight">
            文章预览
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            以读者视角查看标题、栏目与正文，确认无误后再通过或驳回。
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[70vh] overflow-y-auto pr-1">
          {isLoading ? (
            <div>
              <Skeleton className="h-7 w-2/3" />
              <Skeleton className="mt-3 h-3 w-48" />
              <Skeleton className="mt-6 h-48 w-full" />
              <Skeleton className="mt-3 h-4 w-full" />
              <Skeleton className="mt-2 h-4 w-5/6" />
            </div>
          ) : isError ? (
            <div className="border-l-2 border-black py-4 pl-4">
              <p className="text-sm text-black">
                {getApiErrorMessage(error, '文章预览加载失败，请稍后重试')}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 rounded-full border-black/15"
                onClick={() => refetch()}
              >
                <RefreshCw className="size-3.5" />
                重试
              </Button>
            </div>
          ) : data ? (
            <article>
              <h3 className="font-display text-2xl leading-snug tracking-tight text-black">
                {data.title}
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                <span>{data.penName}</span>
                <span aria-hidden="true">·</span>
                <span>{data.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tnum">
                  {formatShortDate(data.publishedAt)}
                </span>
              </div>
              {data.coverUrl ? (
                <Image
                  src={data.coverUrl}
                  alt={`《${data.title}》封面`}
                  sizes="(max-width: 768px) 100vw, 720px"
                  className="mt-4 aspect-video w-full rounded-lg object-cover"
                />
              ) : null}
              <Markdown className="article-prose mt-6 max-w-none">
                {data.content}
              </Markdown>
            </article>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export const ArticlesPanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [page, setPage] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<StatusTabValue>('pending');
  const [searchInput, setSearchInput] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ArticleSummary | null>(null);

  const query: AdminArticleQuery = {
    page,
    pageSize: PAGE_SIZE,
    ...(statusFilter === 'all' ? {} : { status: statusFilter }),
    ...(search ? { search } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'articles', { status: statusFilter, search, page }],
    queryFn: () => adminApi.listArticles(query),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    if (getErrorStatus(error) === 401) {
      logout();
      navigate(LOGIN_REDIRECT);
    }
  }, [error, logout, navigate]);

  const reviewMutation = useMutation({
    mutationFn: (input: {
      id: string;
      approve: boolean;
      rejectReason?: string;
    }) =>
      adminApi.reviewArticle(input.id, {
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
      toast.success(input.approve ? '文章已通过' : '文章已驳回');
      setRejectTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'articles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['subjournals'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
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

  const applySearch = (): void => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-normal tracking-tight text-black">
          文章审核
        </h2>
        {!isLoading && !isError ? (
          <span className="tnum text-xs text-[#6F6F6F]">共 {total} 篇</span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[#6F6F6F]">
        预览正文后决定通过或驳回。驳回需填写理由，作者修改后可重新提交。
      </p>

      <div className="mt-6 space-y-4">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            applySearch();
          }}
        >
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="搜索标题 / 笔名"
            aria-label="搜索文章标题或笔名"
            className="w-full rounded-lg border-black/15 bg-white sm:w-72"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
          >
            查询
          </Button>
        </form>

        <div
          className="flex flex-wrap gap-5 border-b border-black/10"
          role="group"
          aria-label="按状态筛选文章"
        >
          {STATUS_TABS.map((tab: StatusTab) => {
            const selected = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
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
      </div>

      <div className="mt-6 border-t border-black/10">
        {isLoading ? (
          <ul>
            {Array.from({ length: 5 }).map((_, index) => (
              <li key={index} className="border-b border-black/10 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-3 w-40" />
                    <Skeleton className="mt-3 h-6 w-2/3" />
                    <Skeleton className="mt-3 h-3 w-56" />
                  </div>
                  <Skeleton className="h-7 w-32 rounded-full" />
                </div>
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="border-l-2 border-black py-6 pl-4">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '文章加载失败，请稍后重试')}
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
              没有符合条件的文章
            </p>
            <p className="mt-2 text-sm text-[#6F6F6F]">
              切换状态标签或调整搜索关键词后再试。
            </p>
          </div>
        ) : (
          <ul>
            {items.map((article: ArticleSummary) => {
              const isPending = pendingId === article.id;
              const dotColor = article.subjournalColor || '#000000';
              return (
                <li
                  key={article.id}
                  className="border-b border-black/10 py-5 transition-colors hover:bg-black/[0.02]"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span
                          className={cn(
                            article.status === 'pending'
                              ? 'font-medium text-black'
                              : 'text-[#6F6F6F]',
                          )}
                        >
                          {CONTENT_STATUS_LABELS[article.status]}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#6F6F6F]">
                          <span
                            aria-hidden="true"
                            className="inline-block size-2 rounded-full"
                            style={{ backgroundColor: dotColor }}
                          />
                          {article.subjournalName}
                        </span>
                      </div>
                      <h3 className="font-display mt-2 text-xl leading-snug tracking-tight text-black">
                        {article.status === 'approved' ? (
                          <Link
                            to={`/articles/${article.id}`}
                            className="transition-colors hover:text-[#6F6F6F]"
                          >
                            {article.title}
                          </Link>
                        ) : (
                          article.title
                        )}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                        <span>{article.penName}</span>
                        <span aria-hidden="true">·</span>
                        <span>@{article.authorNickname}</span>
                        <span aria-hidden="true">·</span>
                        <span>{article.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          {formatShortDate(article.publishedAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          {article.likeCount} 赞 · {article.commentCount} 评论 ·{' '}
                          {article.viewCount} 浏览
                        </span>
                      </div>
                      {article.status === 'rejected' && article.rejectReason ? (
                        <p className="mt-2 text-xs text-[#6F6F6F]">
                          驳回理由：{article.rejectReason}
                        </p>
                      ) : null}
                      {article.reviewedByName || article.reviewedAt ? (
                        <p className="tnum mt-1.5 text-xs text-[#6F6F6F]">
                          审核人 {article.reviewedByName || '—'} ·{' '}
                          {article.reviewedAt
                            ? formatDateTime(article.reviewedAt)
                            : '—'}{' '}
                          {CONTENT_STATUS_LABELS[article.status]}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`预览《${article.title}》`}
                        className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                        onClick={() => setPreviewId(article.id)}
                      >
                        预览
                      </Button>
                      {article.status !== 'approved' ? (
                        <Button
                          type="button"
                          size="sm"
                          aria-label={`通过《${article.title}》`}
                          className="rounded-full bg-black px-4 py-1.5 text-xs text-white transition-transform hover:scale-[1.03]"
                          disabled={isPending}
                          onClick={() =>
                            reviewMutation.mutate({
                              id: article.id,
                              approve: true,
                            })
                          }
                        >
                          {isPending ? '处理中…' : '通过'}
                        </Button>
                      ) : null}
                      {article.status === 'pending' ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`驳回《${article.title}》`}
                          className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                          disabled={isPending}
                          onClick={() => setRejectTarget(article)}
                        >
                          驳回
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {!isLoading && !isError && total > PAGE_SIZE ? (
        <Pagination
          page={page}
          totalPages={totalPages}
          onChange={setPage}
          label="文章审核分页"
        />
      ) : null}

      {rejectTarget ? (
        <RejectDialog
          article={rejectTarget}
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

      <ArticlePreviewDialog
        key={previewId ?? 'none'}
        articleId={previewId ?? ''}
        open={previewId !== null}
        onClose={() => setPreviewId(null)}
      />
    </div>
  );
};
