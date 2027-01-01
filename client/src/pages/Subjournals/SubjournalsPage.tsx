import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import {
  CONTENT_STATUS_LABELS,
  type SubjournalSummary,
} from '@shared/api.interface';
import { subjournalsApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
import { Reveal } from '@client/src/components/Reveal';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatShortDate } from '@client/src/lib/format';
import { CreateSubjournalDialog } from './CreateSubjournalDialog';

const APPLY_LOGIN_LINK = '/login?redirect=%2Fsubjournals';
const PRIMARY_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]';

const SubjournalListSkeleton = ({ rows = 4 }: { rows?: number }) => {
  return (
    <div>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="border-b border-black/10 py-6">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="mt-3 h-4 w-2/3 max-w-xl" />
          <Skeleton className="mt-3 h-3 w-64" />
        </div>
      ))}
    </div>
  );
};

const MySubjournalsSkeleton = () => {
  return (
    <div className="mt-4 border-t border-black/10">
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={index} className="border-b border-black/10 py-5">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-3 h-3 w-56" />
        </div>
      ))}
    </div>
  );
};

const getEditorNames = (subjournal: SubjournalSummary): string => {
  if (subjournal.editors.length === 0) return subjournal.ownerName;
  return subjournal.editors.map((editor) => editor.displayName).join('、');
};

const SubjournalsPage = () => {
  const { user, loading } = useAuth();
  const [dialogOpen, setDialogOpen] = useState<boolean>(false);

  const subjournalsQuery = useQuery({
    queryKey: ['subjournals'],
    queryFn: () => subjournalsApi.listSubjournals(),
  });

  const mySubjournalsQuery = useQuery({
    queryKey: ['my-subjournals'],
    queryFn: () => subjournalsApi.listMySubjournals(),
    enabled: Boolean(user),
  });

  const items: SubjournalSummary[] = subjournalsQuery.data?.items ?? [];
  const myItems: SubjournalSummary[] = user
    ? mySubjournalsQuery.data?.items ?? []
    : [];

  const applyAction = loading ? null : user ? (
    <Button
      type="button"
      onClick={() => setDialogOpen(true)}
      className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
    >
      申请创建子刊
      <span className="en-label ml-2 hidden sm:inline">New journal</span>
    </Button>
  ) : (
    <Link to={APPLY_LOGIN_LINK} className={PRIMARY_BUTTON_CLASS}>
      申请创建子刊
      <span className="en-label ml-2 hidden sm:inline">New journal</span>
    </Link>
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="Journals"
        title="子刊"
        description="同学们自己主理的小刊，每个子刊有自己的栏目与主编。"
        actions={applyAction}
      />

      <section className="mt-10 border-t border-black/10" aria-label="子刊列表">
        {subjournalsQuery.isLoading ? (
          <SubjournalListSkeleton rows={4} />
        ) : subjournalsQuery.isError ? (
          <div className="border-b border-black/10 py-10">
            <p className="text-sm text-black">
              {getApiErrorMessage(
                subjournalsQuery.error,
                '子刊加载失败，请稍后重试',
              )}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4 rounded-full border-black/15 text-black"
              onClick={() => subjournalsQuery.refetch()}
            >
              <RefreshCw className="size-3.5" strokeWidth={1.5} />
              重试
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="border-b border-black/10 py-16 text-center">
            <p className="font-display text-2xl font-normal text-black">
              还没有子刊
            </p>
            <p className="mt-2 text-sm text-[#6F6F6F]">
              还没有子刊，登录后可以申请创建第一本。
            </p>
            <div className="mt-6">
              {user ? (
                <Button
                  type="button"
                  onClick={() => setDialogOpen(true)}
                  className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
                >
                  申请创建子刊
                </Button>
              ) : (
                <Link to={APPLY_LOGIN_LINK} className={PRIMARY_BUTTON_CLASS}>
                  登录后申请创建
                </Link>
              )}
            </div>
          </div>
        ) : (
          <ul>
            {items.map((subjournal, index) => (
              <li key={subjournal.id}>
                <Reveal delay={Math.min(index, 6) * 55}>
                  <Link
                    to={`/subjournals/${subjournal.id}`}
                    className="group lift-card block border-b border-black/10 py-6 hover:bg-black/[0.02]"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-block size-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: subjournal.themeColor || '#000000',
                        }}
                      />
                      <h2 className="font-display text-2xl font-normal leading-tight tracking-tight text-black transition-opacity group-hover:opacity-70 sm:text-3xl">
                        {subjournal.name}
                      </h2>
                    </div>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6F6F6F]">
                      {subjournal.tagline}
                    </p>
                    <p className="tnum mt-3 text-xs text-[#6F6F6F]">
                      主理人 {subjournal.ownerName}
                      <span className="en-label ml-1 hidden sm:inline">
                        Owner
                      </span>{' '}
                      · 主编{' '}
                      <span className="en-label hidden sm:inline">
                        Editor-in-Chief
                      </span>{' '}
                      {getEditorNames(subjournal)} · {subjournal.articleCount}{' '}
                      篇文章
                    </p>
                  </Link>
                </Reveal>
              </li>
            ))}
          </ul>
        )}
      </section>

      {user ? (
        <section className="mt-16" aria-label="我的子刊申请">
          {mySubjournalsQuery.isLoading ? (
            <MySubjournalsSkeleton />
          ) : mySubjournalsQuery.isError ? (
            <p className="text-xs text-[#6F6F6F]">
              我的子刊申请暂时无法加载：
              {getApiErrorMessage(mySubjournalsQuery.error, '请稍后重试')}
            </p>
          ) : myItems.length === 0 ? null : (
            <>
              <p className="eyebrow">My Subjournals</p>
              <h2 className="font-display mt-3 text-3xl font-normal tracking-tight text-black">
                我的子刊申请
              </h2>
              <ul className="mt-4 border-t border-black/10">
                {myItems.map((subjournal) => (
                  <li key={subjournal.id}>
                    <Link
                      to={`/subjournals/${subjournal.id}`}
                      className="group block border-b border-black/10 py-5 transition-colors hover:bg-black/[0.02]"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span
                          aria-hidden="true"
                          className="inline-block size-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              subjournal.themeColor || '#000000',
                          }}
                        />
                        <span className="font-display text-2xl font-normal leading-tight tracking-tight text-black transition-opacity group-hover:opacity-70">
                          {subjournal.name}
                        </span>
                        <span className="text-xs text-[#6F6F6F]">
                          {CONTENT_STATUS_LABELS[subjournal.status]}
                        </span>
                        {!subjournal.isActive ? (
                          <span className="text-xs text-[#6F6F6F]">已停用</span>
                        ) : null}
                        <span className="tnum ml-auto text-xs text-[#6F6F6F]">
                          {formatShortDate(subjournal.createdAt)}
                        </span>
                      </div>
                      {subjournal.status === 'rejected' &&
                      subjournal.rejectReason ? (
                        <p className="mt-2 text-sm text-[#6F6F6F]">
                          驳回理由：{subjournal.rejectReason}
                        </p>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ) : null}

      <CreateSubjournalDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
};

export default SubjournalsPage;
