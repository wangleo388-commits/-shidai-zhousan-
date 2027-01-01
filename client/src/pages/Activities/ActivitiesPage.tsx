import { useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin, Sparkles, Users } from 'lucide-react';
import {
  ACTIVITY_STATUS_LABELS,
  type ActivityItem,
} from '@shared/api.interface';
import { activitiesApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { formatDateTime } from '@client/src/lib/format';
import {
  ActivitySignupCard,
  isRecruitActivity,
} from './ActivitySignupCard';

const ActivityCard = ({ activity }: { activity: ActivityItem }) => {
  const recruit = isRecruitActivity(activity);
  return (
    <article className="activity-card group flex flex-col rounded-3xl border border-white/55 bg-white/55 p-6 shadow-[0_18px_50px_-30px_rgba(60,40,20,0.45)] backdrop-blur-xl transition-transform duration-300 hover:-translate-y-1 sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tracking-wide ${
            activity.status === 'ongoing'
              ? 'bg-[#b03a2e]/10 text-[#b03a2e]'
              : 'bg-black/5 text-[#8a8175]'
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${
              activity.status === 'ongoing' ? 'animate-pulse bg-[#c0392b]' : 'bg-[#b6ad9f]'
            }`}
          />
          {ACTIVITY_STATUS_LABELS[activity.status]}
        </span>
        {recruit ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#1f6b43]/10 px-3 py-1 text-xs font-medium text-[#1f6b43]">
            <Sparkles className="size-3" />
            招募申请
          </span>
        ) : null}
        <span className="tnum ml-auto inline-flex items-center gap-1 text-xs text-[#8a8175]">
          <Users className="size-3.5" />
          {(activity.signupCount ?? 0)} 人参与
        </span>
      </div>

      <h3 className="font-display mt-4 text-2xl leading-snug tracking-tight text-[#2a211a] sm:text-[28px]">
        {activity.title}
      </h3>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#8a8175]">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5" />
          {formatDateTime(activity.startAt)} – {formatDateTime(activity.endAt)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-3.5" />
          线上 · 时代周三
        </span>
      </div>

      {activity.description ? (
        <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-[#5c544a]">
          {activity.description}
        </p>
      ) : null}

      {(activity.participationPoints > 0 || activity.excellencePoints > 0) && (
        <div className="mt-5 flex flex-wrap gap-2 text-xs">
          {activity.participationPoints > 0 ? (
            <span className="rounded-full bg-[#c99a3b]/12 px-3 py-1 text-[#8a6420]">
              参与可得 {activity.participationPoints} 积分
            </span>
          ) : null}
          {activity.excellencePoints > 0 ? (
            <span className="rounded-full bg-[#b03a2e]/10 px-3 py-1 text-[#b03a2e]">
              优秀奖 {activity.excellencePoints} 积分
            </span>
          ) : null}
        </div>
      )}

      <div className="mt-auto pt-6">
        <ActivitySignupCard activity={activity} />
      </div>
    </article>
  );
};

export default function ActivitiesPage() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['activities'],
    queryFn: activitiesApi.listActivities,
  });

  const items = data?.items ?? [];

  return (
    <div className="editorial-page activities-page">
      <PageHeader
        kicker="Activities"
        title="近期活动"
        description="征文、共读与编辑部招募都在这里。登录后即可报名，招募类活动可直接提交申请。"
      />

      {isLoading ? (
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-72 w-full rounded-3xl" />
          ))}
        </div>
      ) : isError ? (
        <div className="mt-10 rounded-3xl border border-[#e7dcc8] bg-white/60 p-10 text-center backdrop-blur">
          <p className="text-sm text-[#7a7165]">
            {error instanceof Error ? error.message : '活动加载失败，请稍后重试'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="liquid-glass liquid-glass-red mt-5 rounded-full px-6 py-2 text-sm text-white"
          >
            重新加载
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-[#d8cbb4] bg-white/40 p-14 text-center backdrop-blur">
          <Sparkles className="mx-auto size-8 text-[#c9a86a]" />
          <p className="font-display mt-4 text-xl text-[#3a3128]">暂无进行中的活动</p>
          <p className="mt-2 text-sm text-[#8a8175]">新活动发布后会第一时间出现在这里。</p>
        </div>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {items.map((activity) => (
            <ActivityCard key={activity.id} activity={activity} />
          ))}
        </div>
      )}
    </div>
  );
}
