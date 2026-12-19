import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import {
  ACTIVITY_STATUS_LABELS,
  type ActivityItem,
} from '@shared/api.interface';
import { activitiesApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const ActivitiesSkeleton = () => (
  <div>
    {Array.from({ length: 3 }).map((_, index) => (
      <div key={index} className="border-b border-black/10 py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-12" />
        </div>
        <Skeleton className="mt-3 h-3 w-64" />
        <div className="mt-4 space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
        <Skeleton className="mt-4 h-4 w-48" />
      </div>
    ))}
  </div>
);

const ActivitiesPage = () => {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['activities'],
    queryFn: () => activitiesApi.listActivities(),
  });

  const items: ActivityItem[] = data?.items ?? [];

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="Activities"
        title="活动"
        titleEn="Events"
        description="管理员发布的创作活动与积分奖励，参与活动可获得额外积分。"
      />

      <div className="mt-4">
        {isLoading ? (
          <ActivitiesSkeleton />
        ) : isError ? (
          <div className="border-b border-black/10 py-8">
            <p className="text-sm text-[#6F6F6F]">
              {getApiErrorMessage(error, '活动加载失败，请稍后重试')}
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
          <div className="border-b border-black/10 py-12 text-center">
            <p className="font-display text-2xl font-normal">
              暂时没有活动，等待管理员发布。
            </p>
          </div>
        ) : (
          items.map((item: ActivityItem) => (
            <article key={item.id} className="border-b border-black/10 py-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl font-normal tracking-tight text-black sm:text-3xl">
                  {item.title}
                </h2>
                <span
                  className={cn(
                    'text-xs',
                    item.status === 'ongoing'
                      ? 'text-black'
                      : 'text-[#6F6F6F]',
                  )}
                >
                  {ACTIVITY_STATUS_LABELS[item.status]}
                </span>
              </div>
              <p className="tnum mt-2 text-xs text-[#6F6F6F]">
                {formatDateTime(item.startAt)} – {formatDateTime(item.endAt)}
              </p>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#6F6F6F]">
                {item.description}
              </p>
              <p className="tnum mt-4 text-sm text-black">
                参与奖 {item.participationPoints} 分 · 优秀奖{' '}
                {item.excellencePoints} 分
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
};

export default ActivitiesPage;
