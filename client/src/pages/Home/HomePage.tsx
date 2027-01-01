import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import {
  activitiesApi,
  articlesApi,
  leaderboardApi,
  pollsApi,
  subjournalsApi,
} from '@client/src/api';
import { SiteFooter } from '@client/src/components/SiteFooter';
import { SiteHeader } from '@client/src/components/SiteHeader';
import { ChristmasArt } from '@client/src/components/christmas/ChristmasArt';
import { NewYearHero, NewYearSectionMascot } from '@client/src/components/newyear/NewYearHero';
import { CampusHeroBackdrop } from '@client/src/components/home/CampusBackdrop';
import { ArticleListSkeleton } from '@client/src/components/articles/ArticleListSkeleton';
import { ArticleRow } from '@client/src/components/articles/ArticleRow';
import { CountUp } from '@client/src/components/CountUp';
import { Reveal } from '@client/src/components/Reveal';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { useSiteSettings } from '@client/src/lib/site-settings';
import { useTheme } from '@client/src/lib/theme';
import { formatShortDate } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

interface HeroWord {
  text: string;
  muted?: boolean;
}

const HERO_QUOTE =
  'Let every voice be heard, for free expression is the heart of freedom.';

const DESKTOP_HERO_LINES: HeroWord[][] = [
  [{ text: 'Let' }, { text: 'every' }, { text: 'voice' }],
  [
    { text: 'be' },
    { text: 'heard,' },
    { text: 'for' },
    { text: 'free', muted: true },
    { text: 'expression', muted: true },
  ],
  [
    { text: 'is' },
    { text: 'the' },
    { text: 'heart' },
    { text: 'of' },
    { text: 'freedom.', muted: true },
  ],
];

const MOBILE_HERO_LINES: HeroWord[][] = [
  [
    { text: 'Let' },
    { text: 'every' },
    { text: 'voice' },
    { text: 'be' },
    { text: 'heard,' },
  ],
  [
    { text: 'for' },
    { text: 'free', muted: true },
    { text: 'expression', muted: true },
  ],
  [
    { text: 'is' },
    { text: 'the' },
    { text: 'heart' },
    { text: 'of' },
    { text: 'freedom.', muted: true },
  ],
];

const HeroLines = ({
  lines,
  className,
}: {
  lines: HeroWord[][];
  className?: string;
}) => (
  <span className={className} aria-hidden="true">
    {lines.map((words, lineIndex) => (
      <span key={lineIndex} className="hero-quote-line">
        {words.map((word, wordIndex) => (
          <span
            key={`${word.text}-${lineIndex}-${wordIndex}`}
            className={cn('hero-word', word.muted && 'is-muted')}
            style={{
              '--word-delay': `${lineIndex * 120 + wordIndex * 55}ms`,
            }}
          >
            {word.text}
          </span>
        ))}
      </span>
    ))}
  </span>
);

const HomePage = () => {
  const { user } = useAuth();
  const { settings } = useSiteSettings();
  const { theme } = useTheme();
  const isNewYear = theme === 'newyear';

  const articlesQuery = useQuery({
    queryKey: ['articles', { page: 1, pageSize: 5 }],
    queryFn: () => articlesApi.listArticles({ page: 1, pageSize: 5 }),
  });
  const subjournalsQuery = useQuery({
    queryKey: ['subjournals'],
    queryFn: () => subjournalsApi.listSubjournals(),
  });
  const leaderboardQuery = useQuery({
    queryKey: ['leaderboard', 'all'],
    queryFn: () => leaderboardApi.getLeaderboard('all'),
  });
  const activitiesQuery = useQuery({
    queryKey: ['activities'],
    queryFn: () => activitiesApi.listActivities(),
  });
  const pollsQuery = useQuery({
    queryKey: ['polls'],
    queryFn: () => pollsApi.listPolls(),
  });

  const writeHref = user ? '/write' : '/login?redirect=%2Fwrite';
  const userHomeHref = user
    ? `/users/${user.id}`
    : '/login?redirect=%2Fmine';
  const latestArticles = articlesQuery.data?.items ?? [];
  const subjournals = subjournalsQuery.data?.items ?? [];
  const topRanking = (leaderboardQuery.data?.items ?? []).slice(0, 5);
  const ongoingActivities = (activitiesQuery.data?.items ?? []).filter(
    (item) => item.status === 'ongoing',
  );
  const ongoingPolls = (pollsQuery.data?.items ?? []).filter(
    (item) => item.status === 'ongoing',
  );

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-clip bg-background">
      <CampusHeroBackdrop images={settings.backgroundImages} />
      <SiteHeader variant="home" />

      {isNewYear ? (
        <NewYearHero
          siteName={settings.siteName}
          writeHref={writeHref}
          userHref={userHomeHref}
        />
      ) : (
        <section className="hero-stage-scrim relative z-40 flex min-h-[calc(100svh-84px)] flex-col items-center justify-center px-4 pb-24 pt-8 text-center sm:px-6 sm:pb-32 sm:pt-10">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center">
            <p className="animate-fade-rise mb-7 inline-flex items-center gap-3 text-xs font-medium tracking-[0.18em] text-black/60 sm:mb-9">
              <span aria-hidden="true" className="h-px w-6 bg-black/25 sm:w-8" />
              厦门第一中学 · 学生文学刊物
              <span aria-hidden="true" className="h-px w-6 bg-black/25 sm:w-8" />
            </p>
            <h1
              aria-label={HERO_QUOTE}
              className="hero-quote mx-auto w-full max-w-full text-center"
            >
              <HeroLines
                lines={DESKTOP_HERO_LINES}
                className="hidden sm:block"
              />
              <HeroLines lines={MOBILE_HERO_LINES} className="sm:hidden" />
            </h1>

            <Link
              to={writeHref}
              className="editorial-cta christmas-hero-cta animate-fade-rise-delay-2 mt-14 inline-flex items-center justify-center gap-3 rounded-full bg-black px-8 py-3 text-sm text-white transition-transform hover:scale-[1.03] focus-visible:scale-[1.03] sm:mt-16 sm:px-12 sm:py-5 sm:text-base md:mt-20"
            >
              <ChristmasArt art="santa" size={56} delay={600} />
              开始投稿
              <span className="en-label">Start writing</span>
            </Link>
          </div>
        </section>
      )}

      <div className={cn('relative z-40 w-full bg-background', isNewYear && 'ny-home-main')}>
        <div className="mx-auto max-w-5xl px-6 sm:px-8">
          {settings.announcements.length > 0 ? (
            <section
              className={cn(
                'border-b border-black/10 py-12',
                isNewYear && 'ny-home-section',
              )}
              aria-label="站点公告"
            >
              {isNewYear ? (
                <NewYearSectionMascot index={0} side="right" label="新春佳音" />
              ) : null}
              <p className="eyebrow">Notices</p>
              <h2 className="font-display mt-3 text-3xl font-normal tracking-tight">
                公告
              </h2>
              <div className="mt-6 space-y-5">
                {settings.announcements.map((item) => (
                  <article
                    key={item.id}
                    className="border-l-2 border-black pl-4"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-display text-xl font-normal leading-snug">
                        {item.title}
                      </h3>
                      {item.pinned ? (
                        <span className="text-xs uppercase tracking-[0.16em] text-[#6F6F6F]">
                          置顶
                        </span>
                      ) : null}
                      <span className="tnum text-xs text-[#6F6F6F]">
                        {formatShortDate(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#6F6F6F]">
                      {item.content}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <section
            className={cn(
              'border-b border-black/10 py-12',
              isNewYear && 'ny-home-section',
            )}
            aria-label="最新文章"
          >
            {isNewYear ? (
              <NewYearSectionMascot index={1} side="left" label="开卷有益" />
            ) : null}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Latest</p>
                <h2 className="font-display mt-3 text-3xl font-normal tracking-tight">
                  最新文章
                </h2>
              </div>
              <Link
                to="/articles"
                className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black hover:decoration-2"
              >
                <ChristmasArt art="candy-cane" size={30} delay={120} />
                全部文章
                <span className="en-label ml-1.5 hidden sm:inline">
                  All articles
                </span>
              </Link>
            </div>

            <div className="mt-4">
              {articlesQuery.isLoading ? (
                <ArticleListSkeleton rows={3} />
              ) : articlesQuery.isError ? (
                <div className="border-b border-black/10 py-8">
                  <p className="text-sm text-[#6F6F6F]">
                    {getApiErrorMessage(articlesQuery.error, '文章加载失败')}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4 rounded-full"
                    onClick={() => articlesQuery.refetch()}
                  >
                    <RefreshCw className="size-3.5" />
                    重试
                  </Button>
                </div>
              ) : latestArticles.length === 0 ? (
                <div className="border-b border-black/10 py-12 text-center">
                  <p className="font-display text-2xl font-normal">
                    还没有文章
                  </p>
                  <p className="mt-3 text-sm text-[#6F6F6F]">
                    等第一位同学落笔，这里就会出现第一篇文章。
                    <span className="en-label ml-2 hidden sm:inline">
                      Be the first to write
                    </span>
                  </p>
                  <Button
                    asChild
                    className="mt-6 rounded-full bg-black px-6 text-sm text-white"
                  >
                    <Link to={writeHref}>
                      开始写作
                      <span className="en-label ml-2 hidden sm:inline">
                        Start writing
                      </span>
                    </Link>
                  </Button>
                </div>
              ) : (
                latestArticles.map((article, index) => (
                  <ArticleRow key={article.id} article={article} index={index} />
                ))
              )}
            </div>
          </section>

          <div
            className={cn(
              'grid gap-12 border-b border-black/10 py-12 lg:grid-cols-2',
              isNewYear && 'ny-section-grid',
            )}
          >
            <section
              aria-label="子刊入口"
              className={cn(isNewYear && 'ny-home-section')}
            >
              {isNewYear ? (
                <NewYearSectionMascot index={2} side="left" label="百刊迎春" />
              ) : null}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="eyebrow">Subjournals</p>
                  <h2 className="font-display mt-3 text-3xl font-normal tracking-tight">
                    子刊
                  </h2>
                </div>
                <Link
                  to="/subjournals"
                  className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black hover:decoration-2"
                >
                  <ChristmasArt art="wreath" size={30} delay={240} />
                  全部子刊
                  <span className="en-label ml-1.5 hidden sm:inline">
                    All journals
                  </span>
                </Link>
              </div>
              <div className="mt-4">
                {subjournalsQuery.isLoading ? (
                  <div className="space-y-4 py-4">
                    {Array.from({ length: 3 }).map((_, index) => (
                      <div key={index}>
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="mt-2 h-4 w-56" />
                      </div>
                    ))}
                  </div>
                ) : subjournalsQuery.isError ? (
                  <p className="py-4 text-sm text-[#6F6F6F]">
                    {getApiErrorMessage(subjournalsQuery.error, '子刊加载失败')}
                  </p>
                ) : subjournals.length === 0 ? (
                  <div className="py-8">
                    <p className="text-sm text-[#6F6F6F]">
                      还没有子刊，登录后可以申请创建第一本。
                    </p>
                    <Link
                      to="/subjournals"
                      className="mt-4 inline-block text-sm text-black underline decoration-1 underline-offset-4 hover:decoration-2"
                    >
                      去子刊页看看
                    </Link>
                  </div>
                ) : (
                  subjournals.slice(0, 4).map((item, index) => (
                    <Reveal
                      key={item.id}
                      delay={Math.min(index, 6) * 55}
                    >
                      <Link
                        to={`/subjournals/${item.id}`}
                        className="lift-card flex items-center justify-between gap-4 border-b border-black/10 py-4 hover:bg-black/[0.02]"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="inline-block size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: item.themeColor }}
                          />
                          <span className="font-display truncate text-xl">
                            {item.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-xs text-[#6F6F6F]">
                          {item.articleCount} 篇
                        </span>
                      </Link>
                    </Reveal>
                  ))
                )}
              </div>
            </section>

            <section
              aria-label="榜单入口"
              className={cn(isNewYear && 'ny-home-section')}
            >
              {isNewYear ? (
                <NewYearSectionMascot index={3} side="right" label="榜上有名" />
              ) : null}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="eyebrow">Ranking</p>
                  <h2 className="font-display mt-3 text-3xl font-normal tracking-tight">
                    创作榜
                  </h2>
                </div>
                <Link
                  to="/leaderboard"
                  className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black hover:decoration-2"
                >
                  <ChristmasArt art="star" size={28} delay={360} />
                  查看完整榜单
                  <span className="en-label ml-1.5 hidden sm:inline">
                    Full rankings
                  </span>
                </Link>
              </div>
              <div className="mt-4">
                {leaderboardQuery.isLoading ? (
                  <div className="space-y-4 py-4">
                    {Array.from({ length: 3 }).map((_, index) => (
                      <div key={index} className="flex justify-between">
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="h-4 w-16" />
                      </div>
                    ))}
                  </div>
                ) : leaderboardQuery.isError ? (
                  <p className="py-4 text-sm text-[#6F6F6F]">
                    {getApiErrorMessage(leaderboardQuery.error, '榜单加载失败')}
                  </p>
                ) : topRanking.length === 0 ? (
                  <div className="py-8">
                    <p className="text-sm text-[#6F6F6F]">
                      榜单还在等待第一篇文章。
                    </p>
                  </div>
                ) : (
                  topRanking.map((item, index) => (
                    <Reveal
                      key={item.penNameId}
                      delay={Math.min(index, 6) * 55}
                    >
                      <Link
                        to="/leaderboard"
                        className="lift-card flex items-center justify-between gap-4 border-b border-black/10 py-4 hover:bg-black/[0.02]"
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className="tnum text-xs text-[#6F6F6F]">
                            {String(item.rank).padStart(2, '0')}
                          </span>
                          <span className="font-display truncate text-xl">
                            {item.penName}
                          </span>
                        </span>
                        <span className="tnum shrink-0 text-sm text-[#6F6F6F]">
                          <CountUp value={item.points} /> 分
                        </span>
                      </Link>
                    </Reveal>
                  ))
                )}
              </div>
            </section>
          </div>

          <section
            className={cn(
              'py-12',
              isNewYear && 'ny-home-section',
            )}
            aria-label="投票入口"
          >
            {isNewYear ? (
              <NewYearSectionMascot index={4} side="left" label="众心所向" />
            ) : null}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Polls</p>
                <h2 className="font-display mt-3 text-3xl font-normal tracking-tight">
                  投票
                </h2>
              </div>
              <Link
                to="/polls"
                className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black hover:decoration-2"
              >
                <ChristmasArt art="reindeer" size={32} delay={480} />
                全部投票
                <span className="en-label ml-1.5 hidden sm:inline">All polls</span>
              </Link>
            </div>
            <div className="mt-4">
              {pollsQuery.isLoading ? (
                <div className="space-y-4 py-4">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-4 w-64" />
                </div>
              ) : ongoingPolls.length === 0 ? (
                <p className="py-4 text-sm text-[#6F6F6F]">
                  暂时没有进行中的投票，登录后可以申请发起。
                </p>
              ) : (
                ongoingPolls.slice(0, 3).map((item, index) => (
                  <Reveal key={item.id} delay={Math.min(index, 6) * 55}>
                    <Link
                      to="/polls"
                      className="lift-card block border-b border-black/10 py-5 hover:bg-black/[0.02]"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-display text-xl font-normal">
                          {item.title}
                        </h3>
                        <span className="text-xs text-[var(--primary)]">
                          进行中
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#6F6F6F]">
                        {item.description || '点进去看选项并投票。'}
                      </p>
                      <p className="mt-2 text-xs text-[#6F6F6F]">
                        {item.multiple
                          ? `多选 · 最多 ${item.maxChoices} 项`
                          : '单选'}{' '}
                        · {item.voterCount} 人参与 · {item.totalVotes} 票
                      </p>
                    </Link>
                  </Reveal>
                ))
              )}
            </div>
          </section>

          <section
            className={cn(
              'py-12',
              isNewYear && 'ny-home-section',
            )}
            aria-label="活动入口"
          >
            {isNewYear ? (
              <NewYearSectionMascot index={5} side="right" label="热热闹闹" />
            ) : null}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Activities</p>
                <h2 className="font-display mt-3 text-3xl font-normal tracking-tight">
                  活动
                </h2>
              </div>
              <Link
                to="/activities"
                className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black hover:decoration-2"
              >
                <ChristmasArt art="bell" size={30} delay={600} />
                全部活动
                <span className="en-label ml-1.5 hidden sm:inline">
                  All activities
                </span>
              </Link>
            </div>
            <div className="mt-4">
              {activitiesQuery.isLoading ? (
                <div className="space-y-4 py-4">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-4 w-64" />
                </div>
              ) : ongoingActivities.length === 0 ? (
                <p className="py-4 text-sm text-[#6F6F6F]">
                  暂时没有进行中的活动。
                </p>
              ) : (
                ongoingActivities.slice(0, 3).map((item, index) => (
                  <Reveal key={item.id} delay={Math.min(index, 6) * 55}>
                    <Link
                      to="/activities"
                      className="lift-card block border-b border-black/10 py-5 hover:bg-black/[0.02]"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-display text-xl font-normal">
                          {item.title}
                        </h3>
                        <span className="text-xs text-[#6F6F6F]">进行中</span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#6F6F6F]">
                        {item.description}
                      </p>
                      <p className="mt-2 text-xs text-[#6F6F6F]">
                        {formatShortDate(item.startAt)} –{' '}
                        {formatShortDate(item.endAt)} · 参与奖{' '}
                        {item.participationPoints} 分 / 优秀奖{' '}
                        {item.excellencePoints} 分
                      </p>
                    </Link>
                  </Reveal>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      <div className="relative z-40 mt-auto">
        <SiteFooter />
      </div>
    </div>
  );
};

export default HomePage;
