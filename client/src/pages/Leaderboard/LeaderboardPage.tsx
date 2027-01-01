import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import {
  DEFAULT_POINT_RULES,
  LEADERBOARD_RANGES,
  LEADERBOARD_RANGE_LABELS,
  type LeaderboardItem,
  type LeaderboardRange,
  type PointRules,
} from '@shared/api.interface';
import { leaderboardApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
import { CountUp } from '@client/src/components/CountUp';
import { Reveal } from '@client/src/components/Reveal';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatShortDate } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const ROW_CLASS =
  'flex items-center justify-between gap-4 border-b border-black/10 py-4';

const parseRange = (value: string | null): LeaderboardRange =>
  value === 'week' ? 'week' : 'all';

const buildRulesDescription = (rules: PointRules): string =>
  `按积分实时统计：文章审核通过 +${rules.article} 分/篇，被点赞 +${rules.like} 分/个，被评论 +${rules.comment} 分/条，浏览量 +${rules.view} 分/次（累计四舍五入），另加活动积分。`;

const LeaderboardSkeleton = () => (
  <div className="mt-4">
    {Array.from({ length: 5 }).map((_, index) => (
      <div key={index} className={ROW_CLASS}>
        <div className="flex items-center gap-4">
          <Skeleton className="h-4 w-6" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <div className="space-y-2">
          <Skeleton className="ml-auto h-5 w-16" />
          <Skeleton className="ml-auto h-3 w-48" />
        </div>
      </div>
    ))}
  </div>
);

const LeaderboardPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const range: LeaderboardRange = parseRange(searchParams.get('range'));

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['leaderboard', range],
    queryFn: () => leaderboardApi.getLeaderboard(range),
  });

  const items: LeaderboardItem[] = data?.items ?? [];
  const rules: PointRules = data?.rules ?? DEFAULT_POINT_RULES;

  const handleRangeChange = (next: LeaderboardRange) => {
    const nextParams = new URLSearchParams(searchParams);
    if (next === 'all') {
      nextParams.delete('range');
    } else {
      nextParams.set('range', next);
    }
    setSearchParams(nextParams, { replace: true });
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="Rankings"
        title="创作榜"
        description={buildRulesDescription(rules)}
      />

      <div
        className="mt-8 flex items-center gap-6 border-b border-black/10"
        role="group"
        aria-label="榜单范围"
      >
        {LEADERBOARD_RANGES.map((item: LeaderboardRange) => {
          const active = item === range;
          return (
            <button
              key={item}
              type="button"
              aria-pressed={active}
              onClick={() => handleRangeChange(item)}
              className={cn(
                '-mb-px border-b-2 pb-2 text-sm transition-colors',
                active
                  ? 'border-black text-black'
                  : 'border-transparent text-[#6F6F6F] hover:text-black',
              )}
            >
              {LEADERBOARD_RANGE_LABELS[item]}
              <span className="en-label ml-1.5 hidden sm:inline">
                {item === 'all' ? 'All time' : 'Weekly'}
              </span>
            </button>
          );
        })}
      </div>

      {range === 'week' ? (
        <p className="mt-3 text-xs text-[#6F6F6F]">
          {data?.weekStart
            ? `周榜统计北京时间本周一 00:00 起的积分（${formatShortDate(data.weekStart)} 起）。`
            : '周榜统计北京时间本周一 00:00 起的积分。'}
        </p>
      ) : null}

      {isLoading ? (
        <LeaderboardSkeleton />
      ) : isError ? (
        <div className="mt-4 border-b border-black/10 py-8">
          <p className="text-sm text-[#6F6F6F]">
            {getApiErrorMessage(error, '创作榜加载失败，请稍后重试')}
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
        <div className="mt-4 border-b border-black/10 py-12 text-center">
          <p className="font-display text-2xl font-normal">
            榜单还在等待第一篇文章。
          </p>
          <p className="mt-2 text-sm text-[#6F6F6F]">
            The rankings are waiting for the first story.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Button asChild className="rounded-full bg-black px-6 text-sm text-white">
              <Link to="/articles">去看文章</Link>
            </Button>
            {user ? (
              <Button
                asChild
                variant="outline"
                className="rounded-full border-black/15 px-6 text-sm text-black"
              >
                <Link to="/write">开始写作</Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <ol className="mt-4">
          {items.map((item: LeaderboardItem, index) => (
            <li key={item.penNameId}>
              <Reveal
                delay={Math.min(index, 8) * 55}
                className={cn(ROW_CLASS, 'lift-card')}
              >
                <div className="flex min-w-0 items-center gap-4">
                  <span
                    className={cn(
                      'tnum w-8 shrink-0 text-sm',
                      item.rank <= 3 ? 'text-black' : 'text-[#6F6F6F]',
                    )}
                  >
                    {String(item.rank).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <Link
                      to={`/users/${item.userId}`}
                      className="font-display block truncate text-xl text-black hover:underline"
                    >
                      {item.penName}
                    </Link>
                    <p className="mt-1 truncate text-xs text-[#6F6F6F]">
                      @{item.ownerNickname}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="tnum text-base font-medium text-black">
                    <CountUp value={item.points} /> 分
                    <span className="en-label ml-1 hidden sm:inline">Pts</span>
                  </p>
                  <p className="tnum mt-1 text-xs text-[#6F6F6F]">
                    {item.articleCount} 篇 · {item.likeCount} 赞 ·{' '}
                    {item.commentCount} 评论 · {item.viewCount} 浏览
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

export default LeaderboardPage;
