import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import {
  ACCOUNT_TYPE_LABELS,
  type ProfilePenName,
  type SubjournalSummary,
} from '@shared/api.interface';
import { usersApi } from '@client/src/api';
import { ArticleRow } from '@client/src/components/articles/ArticleRow';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatShortDate } from '@client/src/lib/format';

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  const status = (error as { response?: { status?: number } }).response
    ?.status;
  return typeof status === 'number' ? status : undefined;
};

const ProfileSkeleton = () => {
  return (
    <div>
      <Skeleton className="h-3 w-16" />
      <Skeleton className="mt-4 h-12 w-56 max-w-full" />
      <Skeleton className="mt-5 h-4 w-72 max-w-full" />
      <Skeleton className="mt-12 h-8 w-24" />
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={index} className="mt-8 border-t border-black/10 pt-6">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="mt-3 h-3 w-28" />
          <div className="mt-5">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="mt-3 h-4 w-full max-w-xl" />
            <Skeleton className="mt-3 h-3 w-48" />
          </div>
        </div>
      ))}
    </div>
  );
};

const UserProfilePage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { user: currentUser } = useAuth();

  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['user-profile', id],
    queryFn: () => usersApi.getUserProfile(id),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
        <ProfileSkeleton />
      </div>
    );
  }

  if (isError || !profile) {
    const isNotFound = !id || getErrorStatus(error) === 404;
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 sm:px-8 sm:py-24">
        <p className="eyebrow">Profile</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight text-black sm:text-5xl">
          {isNotFound ? '用户不存在' : '用户资料加载失败'}
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#6F6F6F]">
          {isNotFound
            ? '这个链接可能已经失效，或者用户已不存在。'
            : getApiErrorMessage(error, '请稍后重试。')}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
          >
            <ArrowLeft className="size-4" />
            返回首页
          </Link>
          {!isNotFound ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full border-black/15 text-black"
              onClick={() => refetch()}
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const isSelf = currentUser?.id === profile.id;
  const emailVisible = Boolean(profile.email);
  const contactVisible = Boolean(profile.contactInfo);
  const showHiddenEmail = isSelf && !profile.showEmail;
  const showHiddenContact = isSelf && !profile.showContact;

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <header className="border-b border-black/10 pb-8">
        <p className="eyebrow">Profile · Public</p>
        <h1 className="font-display mt-3 text-4xl font-normal leading-tight tracking-tight text-black sm:text-5xl">
          {profile.nickname}
        </h1>
        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6F6F6F]">
          <span>
            {ACCOUNT_TYPE_LABELS[profile.accountType]}
            <span className="en-label ml-1.5 hidden sm:inline">
              {profile.accountType === 'creator' ? 'Creator' : 'Browse'}
            </span>
          </span>
          {emailVisible ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="break-all">{profile.email}</span>
            </>
          ) : showHiddenEmail ? (
            <>
              <span aria-hidden="true">·</span>
              <span>邮箱已隐藏</span>
            </>
          ) : null}
          {contactVisible ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="break-words">
                联系方式 {profile.contactInfo}
              </span>
            </>
          ) : showHiddenContact ? (
            <>
              <span aria-hidden="true">·</span>
              <span>联系方式已隐藏</span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <span className="tnum">
            加入于 {formatShortDate(profile.createdAt)}
          </span>
        </div>
      </header>

      <section className="mt-12" aria-labelledby="profile-pen-names-title">
        <p className="eyebrow">Pen Names</p>
        <h2
          id="profile-pen-names-title"
          className="font-display mt-2 text-2xl font-normal tracking-tight text-black sm:text-3xl"
        >
          笔名
        </h2>

        {profile.penNames.length === 0 ? (
          <p className="mt-4 text-sm text-[#6F6F6F]">
            还没有笔名
            <span className="en-label ml-2 hidden sm:inline">No pen names yet</span>
          </p>
        ) : (
          profile.penNames.map((penName: ProfilePenName) => (
            <div
              key={penName.id}
              className="mt-8 border-t border-black/10 pt-6"
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h3 className="font-display text-2xl font-normal tracking-tight text-black">
                  {penName.name}
                </h3>
                <span className="tnum text-xs text-[#6F6F6F]">
                  {penName.articles.length} 篇已通过
                </span>
              </div>

              {penName.articles.length === 0 ? (
                <p className="mt-4 text-sm text-[#6F6F6F]">
                  这个笔名还没有公开文章
                </p>
              ) : (
                <div className="mt-4">
                  {penName.articles.map((article, index) => (
                    <ArticleRow
                      key={article.id}
                      article={article}
                      index={index}
                      showSubjournal
                    />
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </section>

      <section className="mt-14" aria-labelledby="profile-editorships-title">
        <p className="eyebrow">Editorships</p>
        <h2
          id="profile-editorships-title"
          className="font-display mt-2 text-2xl font-normal tracking-tight text-black sm:text-3xl"
        >
          担任主编的子刊
        </h2>

        {profile.editorships.length === 0 ? (
          <p className="mt-4 text-sm text-[#6F6F6F]">
            暂未担任任何子刊的主编
            <span className="en-label ml-2 hidden sm:inline">
              No editorships yet
            </span>
          </p>
        ) : (
          <ul className="mt-4">
            {profile.editorships.map((subjournal: SubjournalSummary) => (
              <li key={subjournal.id}>
                <Link
                  to={`/subjournals/${subjournal.id}`}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-black/10 py-4 transition-colors hover:bg-black/[0.02]"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="inline-block size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: subjournal.themeColor }}
                    />
                    <span className="font-display truncate text-xl text-black">
                      {subjournal.name}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 text-xs text-[#6F6F6F]">
                    {subjournal.tagline}
                  </span>
                  <span className="tnum shrink-0 text-xs text-[#6F6F6F]">
                    {subjournal.articleCount} 篇
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default UserProfilePage;
