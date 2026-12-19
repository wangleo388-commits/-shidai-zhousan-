import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type {
  AdminCommentItem,
  AdminCommentQuery,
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
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';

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

export const CommentsPanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [page, setPage] = useState<number>(1);
  const [searchInput, setSearchInput] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<AdminCommentItem | null>(
    null,
  );
  const [pendingId, setPendingId] = useState<string | null>(null);

  const query: AdminCommentQuery = {
    page,
    pageSize: PAGE_SIZE,
    ...(search ? { search } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'comments', { search, page }],
    queryFn: () => adminApi.listComments(query),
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

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteComment(id),
    retry: false,
    onMutate: (id: string) => {
      setPendingId(id);
    },
    onSuccess: () => {
      toast.success('评论已删除，相关积分已同步扣减');
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'comments'] });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(LOGIN_REDIRECT);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '删除评论失败，请稍后重试'));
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
          评论管理
        </h2>
        {!isLoading && !isError ? (
          <span className="tnum text-xs text-[#6F6F6F]">共 {total} 条</span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[#6F6F6F]">
        搜索并清理不当评论。删除评论会同步扣减相关积分。
      </p>

      <form
        className="mt-6 flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          applySearch();
        }}
      >
        <Input
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="搜索评论内容 / 作者"
          aria-label="搜索评论内容或作者"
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

      <div className="mt-6 border-t border-black/10">
        {isLoading ? (
          <ul>
            {Array.from({ length: 5 }).map((_, index) => (
              <li key={index} className="border-b border-black/10 py-5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-3/4" />
                <Skeleton className="mt-3 h-3 w-56" />
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="border-l-2 border-black py-6 pl-4">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '评论加载失败，请稍后重试')}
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
              暂无评论
            </p>
            <p className="mt-2 text-sm text-[#6F6F6F]">
              {search ? '换个关键词试试，或清空搜索条件。' : '读者留言后会出现在这里。'}
            </p>
          </div>
        ) : (
          <ul>
            {items.map((item: AdminCommentItem) => {
              const isPending = pendingId === item.id;
              return (
                <li
                  key={item.id}
                  className="border-b border-black/10 py-5 transition-colors hover:bg-black/[0.02]"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-black">
                        {item.authorName}
                      </p>
                      <p className="mt-1.5 break-words text-sm leading-relaxed text-black">
                        {item.content}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                        <span>
                          评论于{' '}
                          <Link
                            to={`/articles/${item.articleId}`}
                            className="underline decoration-1 underline-offset-4 transition-colors hover:text-black"
                          >
                            {item.articleTitle}
                          </Link>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`删除 ${item.authorName} 的评论`}
                        className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                        disabled={isPending}
                        onClick={() => setDeleteTarget(item)}
                      >
                        删除
                      </Button>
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
          label="评论分页"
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
              删除评论
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
              {deleteTarget
                ? `删除后，${deleteTarget.authorName} 的这条评论将不再展示，作者因该评论获得的积分会同步扣减。`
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
