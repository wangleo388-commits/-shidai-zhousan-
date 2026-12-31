import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search } from 'lucide-react';
import type {
  ArticleLikeLogItem,
  SiteAccessLogItem,
} from '@shared/api.interface';
import { accessLogApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;
type Tab = 'visits' | 'likes';

const Pagination = ({
  page,
  total,
  onPageChange,
}: {
  page: number;
  total: number;
  onPageChange: (page: number) => void;
}) => {
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (total <= PAGE_SIZE) return null;
  return (
    <nav
      className="mt-8 flex items-center justify-center gap-3"
      aria-label="分页"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="rounded-full border-black/15 px-4 py-1.5 text-xs"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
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
        onClick={() => onPageChange(page + 1)}
      >
        下一页
      </Button>
    </nav>
  );
};

export const AccessLogPanel = () => {
  const [tab, setTab] = useState<Tab>('visits');
  const [page, setPage] = useState<number>(1);
  const [ipInput, setIpInput] = useState('');
  const [appliedIp, setAppliedIp] = useState('');

  const visitsQuery = useQuery({
    queryKey: ['admin', 'access-log', { page, ip: appliedIp }],
    queryFn: () =>
      accessLogApi.adminListAccessLog({
        page,
        pageSize: PAGE_SIZE,
        ...(appliedIp.trim() ? { ip: appliedIp.trim() } : {}),
      }),
    enabled: tab === 'visits',
  });

  const likesQuery = useQuery({
    queryKey: ['admin', 'access-log-likes', { page }],
    queryFn: () =>
      accessLogApi.adminListArticleLikes({ page, pageSize: PAGE_SIZE }),
    enabled: tab === 'likes',
  });

  const switchTab = (next: Tab) => {
    setTab(next);
    setPage(1);
  };

  const applyIpFilter = () => {
    setAppliedIp(ipInput.trim());
    setPage(1);
  };

  const visits: SiteAccessLogItem[] = visitsQuery.data?.items ?? [];
  const visitsTotal = visitsQuery.data?.total ?? 0;
  const likes: ArticleLikeLogItem[] = likesQuery.data?.items ?? [];
  const likesTotal = likesQuery.data?.total ?? 0;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-normal tracking-tight text-black">
          访问日志
        </h2>
        {tab === 'visits' ? (
          <span className="tnum text-xs text-[#6F6F6F]">
            共 {visitsTotal} 次访问
          </span>
        ) : (
          <span className="tnum text-xs text-[#6F6F6F]">
            共 {likesTotal} 次点赞
          </span>
        )}
      </div>
      <p className="mt-2 text-sm text-[#6F6F6F]">
        记录谁在什么时候访问了哪个页面，以及哪些账号点赞了哪些文章。仅超级管理员可见。
      </p>

      <div
        className="mt-6 inline-flex items-center gap-4 border-b border-black/10 pb-2 text-sm"
        role="tablist"
        aria-label="访问日志分类"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'visits'}
          onClick={() => switchTab('visits')}
          className={cn(
            'pb-0.5 transition-colors',
            tab === 'visits'
              ? 'border-b border-black text-black'
              : 'text-[#6F6F6F] hover:text-black',
          )}
        >
          访问记录
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'likes'}
          onClick={() => switchTab('likes')}
          className={cn(
            'pb-0.5 transition-colors',
            tab === 'likes'
              ? 'border-b border-black text-black'
              : 'text-[#6F6F6F] hover:text-black',
          )}
        >
          点赞记录
        </button>
      </div>

      {tab === 'visits' ? (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={ipInput}
              onChange={(event) => setIpInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') applyIpFilter();
              }}
              placeholder="按 IP 筛选，如 1.2.3.4"
              className="w-56 rounded-lg border-black/15 bg-white"
              aria-label="按 IP 筛选访问记录"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full border-black/15"
              onClick={applyIpFilter}
            >
              <Search className="size-3.5" />
              筛选
            </Button>
            {appliedIp ? (
              <button
                type="button"
                className="text-xs text-[#6F6F6F] underline decoration-1 underline-offset-4 hover:text-black"
                onClick={() => {
                  setIpInput('');
                  setAppliedIp('');
                  setPage(1);
                }}
              >
                清除筛选
              </button>
            ) : null}
          </div>

          <div className="mt-4 border-t border-black/10">
            {visitsQuery.isLoading ? (
              <ul>
                {Array.from({ length: 6 }).map((_, index) => (
                  <li key={index} className="border-b border-black/10 py-4">
                    <Skeleton className="h-3 w-56" />
                    <Skeleton className="mt-2 h-4 w-2/3" />
                  </li>
                ))}
              </ul>
            ) : visitsQuery.isError ? (
              <div className="border-l-2 border-black py-6 pl-4">
                <p className="text-sm text-black">
                  {getApiErrorMessage(visitsQuery.error, '访问日志加载失败，请稍后重试')}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4 rounded-full border-black/15"
                  onClick={() => visitsQuery.refetch()}
                >
                  <RefreshCw className="size-3.5" />
                  重试
                </Button>
              </div>
            ) : visits.length === 0 ? (
              <div className="rounded-lg border border-dashed border-black/15 px-6 py-14 text-center">
                <p className="font-display text-xl tracking-tight text-black">
                  暂无访问记录
                </p>
                <p className="mt-2 text-sm text-[#6F6F6F]">
                  网站被访问后，这里会记录 IP、账号与访问路径。
                </p>
              </div>
            ) : (
              <ul>
                {visits.map((item: SiteAccessLogItem) => (
                  <li
                    key={item.id}
                    className="border-b border-black/10 py-4 transition-colors hover:bg-black/[0.02]"
                  >
                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="tnum font-medium text-black">
                            {item.ip}
                          </span>
                          {item.userId ? (
                            <>
                              <span aria-hidden="true" className="text-[#6F6F6F]">
                                ·
                              </span>
                              <span className="text-black">
                                {item.nickname || item.username || '—'}
                              </span>
                              {item.username ? (
                                <span className="text-[#6F6F6F]">
                                  @{item.username}
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <>
                              <span aria-hidden="true" className="text-[#6F6F6F]">
                                ·
                              </span>
                              <span className="text-[#6F6F6F]">未登录</span>
                            </>
                          )}
                        </div>
                        <p className="tnum mt-1 truncate text-sm text-black">
                          {item.path}
                        </p>
                        {item.userAgent ? (
                          <p className="mt-0.5 truncate text-xs text-[#6F6F6F]">
                            {item.userAgent}
                          </p>
                        ) : null}
                      </div>
                      <span className="tnum shrink-0 text-xs text-[#6F6F6F]">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Pagination
            page={page}
            total={visitsTotal}
            onPageChange={setPage}
          />
        </div>
      ) : (
        <div className="mt-4">
          <div className="border-t border-black/10">
            {likesQuery.isLoading ? (
              <ul>
                {Array.from({ length: 6 }).map((_, index) => (
                  <li key={index} className="border-b border-black/10 py-4">
                    <Skeleton className="h-3 w-56" />
                    <Skeleton className="mt-2 h-4 w-2/3" />
                  </li>
                ))}
              </ul>
            ) : likesQuery.isError ? (
              <div className="border-l-2 border-black py-6 pl-4">
                <p className="text-sm text-black">
                  {getApiErrorMessage(likesQuery.error, '点赞记录加载失败，请稍后重试')}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4 rounded-full border-black/15"
                  onClick={() => likesQuery.refetch()}
                >
                  <RefreshCw className="size-3.5" />
                  重试
                </Button>
              </div>
            ) : likes.length === 0 ? (
              <div className="rounded-lg border border-dashed border-black/15 px-6 py-14 text-center">
                <p className="font-display text-xl tracking-tight text-black">
                  暂无点赞记录
                </p>
                <p className="mt-2 text-sm text-[#6F6F6F]">
                  用户点赞文章后会在这里记录。
                </p>
              </div>
            ) : (
              <ul>
                {likes.map((item: ArticleLikeLogItem) => (
                  <li
                    key={item.id}
                    className="border-b border-black/10 py-4 transition-colors hover:bg-black/[0.02]"
                  >
                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                          <span className="font-medium text-black">
                            {item.nickname || item.username || '—'}
                          </span>
                          {item.username ? (
                            <span className="text-[#6F6F6F]">
                              @{item.username}
                            </span>
                          ) : null}
                          <span aria-hidden="true" className="text-[#6F6F6F]">
                            点赞了
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm text-black">
                          {item.articleTitle || '（文章已删除）'}
                        </p>
                      </div>
                      <span className="tnum shrink-0 text-xs text-[#6F6F6F]">
                        {formatDateTime(item.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Pagination page={page} total={likesTotal} onPageChange={setPage} />
        </div>
      )}
    </div>
  );
};
