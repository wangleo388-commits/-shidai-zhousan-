import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import type {
  ArticleSummary,
  SubjournalSummary,
} from '@shared/api.interface';
import { articlesApi, subjournalsApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
import { ArticleListSkeleton } from '@client/src/components/articles/ArticleListSkeleton';
import { ArticleRow } from '@client/src/components/articles/ArticleRow';
import { Button } from '@client/src/components/ui/button';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;

type PageItem = number | 'start-ellipsis' | 'end-ellipsis';

const buildPageItems = (current: number, total: number): PageItem[] => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }
  const items: PageItem[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) items.push('start-ellipsis');
  for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
    items.push(pageNumber);
  }
  if (end < total - 1) items.push('end-ellipsis');
  items.push(total);
  return items;
};

const ArticlesPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawSubjournalId = searchParams.get('subjournalId');
  const subjournalId =
    rawSubjournalId && rawSubjournalId.trim() ? rawSubjournalId : undefined;

  const pageParam = Number(searchParams.get('page') ?? '1');
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['articles', { subjournalId, page }],
    queryFn: () =>
      articlesApi.listArticles({
        subjournalId,
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const { data: subjournalsData } = useQuery({
    queryKey: ['subjournals'],
    queryFn: () => subjournalsApi.listSubjournals(),
  });

  const items = useMemo<ArticleSummary[]>(() => data?.items ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const subjournals = useMemo<SubjournalSummary[]>(
    () => subjournalsData?.items ?? [],
    [subjournalsData],
  );

  const pageItems = useMemo<PageItem[]>(
    () => buildPageItems(page, totalPages),
    [page, totalPages],
  );

  const writeHref = user ? '/write' : '/login?redirect=%2Fwrite';

  const selectSubjournal = (nextSubjournalId?: string): void => {
    const next = new URLSearchParams(searchParams);
    if (nextSubjournalId) {
      next.set('subjournalId', nextSubjournalId);
    } else {
      next.delete('subjournalId');
    }
    next.delete('page');
    setSearchParams(next);
  };

  const goToPage = (nextPage: number): void => {
    const next = new URLSearchParams(searchParams);
    if (nextPage <= 1) {
      next.delete('page');
    } else {
      next.set('page', String(nextPage));
    }
    setSearchParams(next);
  };

  const tabClass = (active: boolean): string =>
    cn(
      '-mb-px shrink-0 whitespace-nowrap border-b-2 pb-3 text-sm transition-colors',
      active
        ? 'border-black text-black'
        : 'border-transparent text-[#6F6F6F] hover:text-black',
    );

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="Articles"
        title="文章"
        description={
          isLoading || isError ? (
            '按发布时间排序'
          ) : (
            <>
              <span className="tnum">共 {total} 篇</span>，按发布时间排序
            </>
          )
        }
        actions={
          <Link
            to={writeHref}
            className="inline-flex items-center justify-center rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
          >
            开始投稿
          </Link>
        }
      />

      <div
        className="mt-8 flex items-center gap-6 overflow-x-auto border-b border-black/10"
        role="group"
        aria-label="按子刊筛选"
      >
        <button
          type="button"
          aria-pressed={!subjournalId}
          onClick={() => selectSubjournal(undefined)}
          className={tabClass(!subjournalId)}
        >
          全部
        </button>
        {subjournals.map((subjournal) => (
          <button
            key={subjournal.id}
            type="button"
            aria-pressed={subjournalId === subjournal.id}
            onClick={() => selectSubjournal(subjournal.id)}
            className={tabClass(subjournalId === subjournal.id)}
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block size-2 rounded-full"
                style={{ backgroundColor: subjournal.themeColor }}
              />
              {subjournal.name}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-2">
        {isLoading ? (
          <ArticleListSkeleton rows={5} />
        ) : isError ? (
          <div className="border-b border-black/10 py-12">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '文章加载失败，请稍后重试')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4 rounded-full border-black/15 text-black"
              onClick={() => refetch()}
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="border-b border-black/10 py-16 text-center">
            <p className="font-display text-2xl text-black sm:text-3xl">
              还没有文章，等第一位同学落笔。
            </p>
            <Link
              to={writeHref}
              className="mt-6 inline-flex items-center gap-1.5 text-sm text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
            >
              去写文章
              <ArrowRight className="size-4" />
            </Link>
          </div>
        ) : (
          items.map((article, index) => (
            <ArticleRow
              key={article.id}
              article={article}
              index={(page - 1) * PAGE_SIZE + index}
              showSubjournal={!subjournalId}
            />
          ))
        )}
      </div>

      {!isLoading && !isError && totalPages > 1 ? (
        <nav
          aria-label="分页"
          className="mt-10 flex items-center justify-between gap-4"
        >
          <button
            type="button"
            aria-label="上一页"
            disabled={page <= 1}
            onClick={() => goToPage(page - 1)}
            className="inline-flex items-center gap-1 text-sm text-black transition-colors hover:text-[#6F6F6F] disabled:pointer-events-none disabled:text-black/25"
          >
            <ChevronLeft className="size-4" />
            上一页
          </button>

          <div className="flex items-center gap-1">
            {pageItems.map((item) =>
              typeof item === 'number' ? (
                <button
                  key={item}
                  type="button"
                  onClick={() => goToPage(item)}
                  aria-current={item === page ? 'page' : undefined}
                  className={cn(
                    'tnum inline-flex size-8 items-center justify-center rounded-full text-sm transition-colors',
                    item === page
                      ? 'font-medium text-black underline decoration-1 underline-offset-4'
                      : 'text-[#6F6F6F] hover:text-black',
                  )}
                >
                  {item}
                </button>
              ) : (
                <span
                  key={item}
                  aria-hidden="true"
                  className="inline-flex size-8 items-center justify-center text-sm text-[#6F6F6F]"
                >
                  …
                </span>
              ),
            )}
          </div>

          <button
            type="button"
            aria-label="下一页"
            disabled={page >= totalPages}
            onClick={() => goToPage(page + 1)}
            className="inline-flex items-center gap-1 text-sm text-black transition-colors hover:text-[#6F6F6F] disabled:pointer-events-none disabled:text-black/25"
          >
            下一页
            <ChevronRight className="size-4" />
          </button>
        </nav>
      ) : null}
    </div>
  );
};

export default ArticlesPage;
