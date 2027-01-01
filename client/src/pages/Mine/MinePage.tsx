import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  CONTENT_STATUS_LABELS,
  type ArticleSummary,
} from '@shared/api.interface';
import { articlesApi } from '@client/src/api';
import { ArticleListSkeleton } from '@client/src/components/articles/ArticleListSkeleton';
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
  AlertDialogTrigger,
} from '@client/src/components/ui/alert-dialog';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatShortDate } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
};

const MineSkeleton = () => (
  <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
    <div className="border-b border-black/10 pb-8">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-4 h-10 w-48" />
      <Skeleton className="mt-4 h-4 w-72" />
    </div>
    <ArticleListSkeleton rows={4} />
  </div>
);

const MinePage = () => {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState<number>(1);
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-articles', page],
    queryFn: () => articlesApi.listMyArticles({ page, pageSize: PAGE_SIZE }),
    enabled: Boolean(user),
  });

  const totalForClamp = data?.total ?? 0;

  useEffect(() => {
    if (!data) return;
    const lastPage = Math.max(1, Math.ceil(totalForClamp / PAGE_SIZE));
    if (page > lastPage) {
      setPage(lastPage);
    }
  }, [data, totalForClamp, page]);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => articlesApi.deleteArticle(id),
    retry: false,
    onSuccess: () => {
      toast.success('文章已删除');
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['subjournals'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        setLoggingOut(true);
        logout();
        navigate('/login?redirect=%2Fmine', { replace: true });
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '删除失败，请稍后重试'));
    },
  });

  if (loading) {
    return <MineSkeleton />;
  }

  if (!user) {
    if (loggingOut) return null;
    return <Navigate to="/login?redirect=%2Fmine" replace />;
  }

  const items: ArticleSummary[] = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1,
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="My stories"
        title="我的文章"
        description={`${user.nickname} 发布的文章，含待审核与已驳回稿件。`}
        actions={
          <>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-black/15"
            >
              <Link to="/pen-names">我的笔名</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-black/15"
            >
              <Link to="/account">账号设置</Link>
            </Button>
            <Button
              asChild
              className="rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
            >
              <Link to="/write">写文章</Link>
            </Button>
          </>
        }
      />

      <div className="mt-2">
        {isLoading ? (
          <ArticleListSkeleton rows={4} />
        ) : isError ? (
          <div className="border-b border-black/10 py-10">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '加载失败，请稍后重试')}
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
          <div className="border-b border-black/10 py-16 text-center">
            <p className="font-display text-2xl font-normal">
              还没有发布文章
            </p>
            <p className="mt-3 text-sm text-[#6F6F6F]">
              写下第一篇，你的文章会出现在这里。
            </p>
            <Button
              asChild
              className="mt-6 rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
            >
              <Link to="/write">写第一篇文章</Link>
            </Button>
          </div>
        ) : (
          items.map((article: ArticleSummary) => (
            <article
              key={article.id}
              className="border-b border-black/10 py-7 transition-colors hover:bg-black/[0.02]"
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block size-2 rounded-full"
                    style={{ backgroundColor: article.subjournalColor }}
                  />
                  {article.subjournalName}
                </span>
                <span
                  className={cn(
                    article.status === 'approved'
                      ? 'text-[#6F6F6F]'
                      : 'text-black',
                  )}
                >
                  {CONTENT_STATUS_LABELS[article.status]}
                </span>
                {article.status === 'rejected' ? (
                  <span className="text-black">
                    驳回理由：{article.rejectReason || '未填写驳回理由'}
                  </span>
                ) : null}
              </div>

              {article.status === 'approved' ? (
                <Link
                  to={`/articles/${article.id}`}
                  className="font-display mt-3 block text-2xl font-normal leading-tight tracking-tight text-black transition-opacity hover:opacity-70 sm:text-3xl"
                >
                  {article.title}
                </Link>
              ) : (
                <h2 className="font-display mt-3 text-2xl font-normal leading-tight tracking-tight text-black sm:text-3xl">
                  {article.title}
                </h2>
              )}

              <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed text-[#6F6F6F]">
                {article.excerpt}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                  <span className="tnum">
                    {formatShortDate(article.publishedAt)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{article.readingMinutes} 分钟阅读</span>
                  <span aria-hidden="true">·</span>
                  <span className="tnum">{article.viewCount} 浏览</span>
                  <span aria-hidden="true">·</span>
                  <span className="tnum">{article.likeCount} 赞</span>
                  <span aria-hidden="true">·</span>
                  <span className="tnum">{article.commentCount} 评论</span>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  {article.status === 'rejected' ? (
                    <span className="font-medium text-black">
                      修改后重新提交
                    </span>
                  ) : null}
                  <Link
                    to={`/write/${article.id}`}
                    className="text-black underline decoration-1 underline-offset-4 transition-colors hover:decoration-2"
                  >
                    编辑
                  </Link>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button
                        type="button"
                        className="text-[#6F6F6F] transition-colors hover:text-black disabled:opacity-40"
                        disabled={deleteMutation.isPending}
                      >
                        删除
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-lg border-black/10 bg-white shadow-none">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="font-display text-2xl font-normal">
                          删除《{article.title}》？
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-sm text-[#6F6F6F]">
                          删除后文章将无法恢复，其他同学也看不到它了。
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-full">
                          取消
                        </AlertDialogCancel>
                        <AlertDialogAction
                          className="rounded-full bg-black text-white"
                          onClick={() => deleteMutation.mutate(article.id)}
                        >
                          确认删除
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {!isLoading && !isError && totalPages > 1 ? (
        <nav
          className="mt-10 flex items-center gap-4 text-sm"
          aria-label="分页"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            className="text-[#6F6F6F] transition-colors hover:text-black disabled:opacity-40"
          >
            上一页
          </button>
          {pageNumbers.map((pageNumber: number) => (
            <button
              key={pageNumber}
              type="button"
              onClick={() => setPage(pageNumber)}
              aria-current={pageNumber === page ? 'page' : undefined}
              className={cn(
                'tnum transition-colors',
                pageNumber === page
                  ? 'font-medium text-black underline decoration-1 underline-offset-4'
                  : 'text-[#6F6F6F] hover:text-black',
              )}
            >
              {pageNumber}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="text-[#6F6F6F] transition-colors hover:text-black disabled:opacity-40"
          >
            下一页
          </button>
        </nav>
      ) : null}
    </div>
  );
};

export default MinePage;
