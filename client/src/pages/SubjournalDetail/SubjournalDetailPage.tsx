import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { CONTENT_STATUS_LABELS } from '@shared/api.interface';
import { articlesApi, subjournalsApi } from '@client/src/api';
import { ArticleListSkeleton } from '@client/src/components/articles/ArticleListSkeleton';
import { ArticleRow } from '@client/src/components/articles/ArticleRow';
import { CampusAmbient } from '@client/src/components/home/CampusBackdrop';
import { Button } from '@client/src/components/ui/button';
import { Image } from '@client/src/components/ui/image';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 10;
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]';

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
};

const SubjournalDetailSkeleton = () => {
  return (
    <div>
      <Skeleton className="h-4 w-24" />
      <Skeleton className="mt-8 h-3 w-24" />
      <Skeleton className="mt-4 h-12 w-2/3 max-w-lg" />
      <Skeleton className="mt-4 h-4 w-full max-w-xl" />
      <Skeleton className="mt-4 h-3 w-64" />
      <div className="mt-10 border-t border-black/10">
        <ArticleListSkeleton rows={5} />
      </div>
    </div>
  );
};

const SubjournalDetailPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [page, setPage] = useState<number>(1);

  const subjournalQuery = useQuery({
    queryKey: ['subjournal', id],
    queryFn: () => subjournalsApi.getSubjournal(id),
    enabled: Boolean(id),
  });

  const subjournal = subjournalQuery.data;
  const canSubmit =
    subjournal?.status === 'approved' && subjournal?.isActive === true;

  const articlesQuery = useQuery({
    queryKey: ['articles', { subjournalId: id, page }],
    queryFn: () =>
      articlesApi.listArticles({ subjournalId: id, page, pageSize: PAGE_SIZE }),
    enabled: Boolean(id) && canSubmit,
  });

  if (subjournalQuery.isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <SubjournalDetailSkeleton />
      </div>
    );
  }

  if (subjournalQuery.isError || !subjournal) {
    const isNotFound = getErrorStatus(subjournalQuery.error) === 404;
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 sm:px-8 sm:py-24">
        <p className="eyebrow">Subjournal</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight text-black sm:text-5xl">
          {isNotFound ? '子刊不存在或尚未通过审核' : '子刊加载失败'}
        </h1>
        <p className="mt-4 text-sm text-[#6F6F6F]">
          {isNotFound
            ? '它可能已被移除，或者尚未通过管理员审核。'
            : getApiErrorMessage(subjournalQuery.error, '请稍后重试。')}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            to="/subjournals"
            className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] transition-colors hover:text-black"
          >
            <ArrowLeft className="size-4" strokeWidth={1.5} />
            返回全部子刊
          </Link>
          {!isNotFound ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full border-black/15 text-black"
              onClick={() => subjournalQuery.refetch()}
            >
              <RefreshCw className="size-3.5" strokeWidth={1.5} />
              重试
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const writePath = `/write?subjournalId=${id}`;
  const loginToWritePath = `/login?redirect=${encodeURIComponent(writePath)}`;
  const editorsText =
    subjournal.editors.length > 0
      ? subjournal.editors.map((editor) => editor.displayName).join('、')
      : subjournal.ownerName;
  const statusText =
    subjournal.status !== 'approved'
      ? CONTENT_STATUS_LABELS[subjournal.status]
      : !subjournal.isActive
        ? '已停用'
        : '';

  const items = articlesQuery.data?.items ?? [];
  const total = articlesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1,
  );

  const submitEntry = user ? (
    <Link to={writePath} className={PRIMARY_BUTTON_CLASS}>
      向该子刊投稿
    </Link>
  ) : (
    <Link to={loginToWritePath} className={PRIMARY_BUTTON_CLASS}>
      登录后投稿
    </Link>
  );

  return (
    <div className="relative isolate overflow-x-clip">
      <CampusAmbient imageIndex={2} />
      <div className="relative z-10 mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <Link
          to="/subjournals"
          className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] transition-colors hover:text-black"
        >
        <ArrowLeft className="size-4" strokeWidth={1.5} />
        全部子刊
      </Link>

      <header className="mt-8">
        <p className="eyebrow">Subjournal</p>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span
            aria-hidden="true"
            className="inline-block size-2 shrink-0 rounded-full"
            style={{ backgroundColor: subjournal.themeColor || '#000000' }}
          />
          <h1 className="font-display text-4xl font-normal leading-tight tracking-tight text-black sm:text-5xl">
            {subjournal.name}
          </h1>
          {statusText ? (
            <span className="text-xs text-[#6F6F6F]">{statusText}</span>
          ) : null}
        </div>

        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#6F6F6F] sm:text-base">
          {subjournal.tagline}
        </p>

        <div className="tnum mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
          <span>
            主理人 {subjournal.ownerName}
            <span className="en-label ml-1 hidden sm:inline">Owner</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            主编 {editorsText}
            <span className="en-label ml-1 hidden sm:inline">
              Editor-in-Chief
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>共 {subjournal.articleCount} 篇文章</span>
        </div>
      </header>

      {subjournal.status === 'rejected' ? (
        <div className="mt-8 border-l-2 border-black pl-4">
          <p className="text-sm leading-relaxed text-black">
            驳回理由：{subjournal.rejectReason || '管理员未填写驳回理由'}
          </p>
        </div>
      ) : null}

      {subjournal.status === 'pending' ? (
        <p className="mt-8 border-l-2 border-black pl-4 text-sm leading-relaxed text-[#6F6F6F]">
          子刊申请正在等待管理员审核，通过后会出现在子刊列表。
        </p>
      ) : null}

      {subjournal.coverUrl ? (
        <Image
          src={subjournal.coverUrl}
          alt={subjournal.name}
          sizes="(max-width: 768px) 100vw, 768px"
          className="mt-8 aspect-[16/9] w-full max-w-3xl rounded-lg object-cover"
        />
      ) : null}

      <div className="mt-8">
        {canSubmit ? (
          submitEntry
        ) : (
          <p className="text-sm text-[#6F6F6F]">该子刊当前不可投稿</p>
        )}
      </div>

      {canSubmit ? (
        <section className="mt-12 border-t border-black/10" aria-label="子刊文章">
          {articlesQuery.isLoading ? (
            <ArticleListSkeleton rows={5} />
          ) : articlesQuery.isError ? (
            <div className="py-10">
              <p className="text-sm text-black">
                {getApiErrorMessage(
                  articlesQuery.error,
                  '文章加载失败，请稍后重试',
                )}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4 rounded-full border-black/15 text-black"
                onClick={() => articlesQuery.refetch()}
              >
                <RefreshCw className="size-3.5" strokeWidth={1.5} />
                重试
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-display text-2xl font-normal text-black">
                这个子刊还没有文章
              </p>
              <div className="mt-5">{submitEntry}</div>
            </div>
          ) : (
            items.map((article, index) => (
              <ArticleRow
                key={article.id}
                article={article}
                index={(page - 1) * PAGE_SIZE + index}
                showSubjournal={false}
              />
            ))
          )}
        </section>
      ) : null}

      {canSubmit &&
      !articlesQuery.isLoading &&
      !articlesQuery.isError &&
      totalPages > 1 ? (
        <nav
          className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
          aria-label="分页"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full border-black/15 text-black"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            aria-label="上一页"
          >
            <ChevronLeft className="size-4" strokeWidth={1.5} />
            上一页
          </Button>
          {pageNumbers.map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              onClick={() => setPage(pageNumber)}
              aria-current={pageNumber === page ? 'page' : undefined}
              aria-label={`第 ${pageNumber} 页`}
              className={cn(
                'tnum inline-flex size-8 items-center justify-center rounded-full border text-sm transition-colors',
                pageNumber === page
                  ? 'border-black bg-black text-white'
                  : 'border-black/10 text-[#6F6F6F] hover:text-black',
              )}
            >
              {pageNumber}
            </button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full border-black/15 text-black"
            disabled={page >= totalPages}
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
            aria-label="下一页"
          >
            下一页
            <ChevronRight className="size-4" strokeWidth={1.5} />
          </Button>
        </nav>
      ) : null}
      </div>
    </div>
  );
};

export default SubjournalDetailPage;
