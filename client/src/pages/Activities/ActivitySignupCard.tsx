import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Send, UserPlus, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  ACTIVITY_APPLY_ROLE_LABELS,
  type ActivityApplyRole,
  type ActivityItem,
} from '@shared/api.interface';
import { activitiesApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Textarea } from '@client/src/components/ui/textarea';
import { useAuth } from '@client/src/lib/auth';
import { getApiErrorMessage } from '@client/src/lib/api-error';

const RECRUIT_PATTERN = /管理员|创作者|版主|运营|编辑|招募|申请加入/;

const ROLE_OPTIONS: ActivityApplyRole[] = ['creator', 'admin'];

export function isRecruitActivity(activity: ActivityItem): boolean {
  return RECRUIT_PATTERN.test(`${activity.title}\n${activity.description}`);
}

interface ActivitySignupCardProps {
  activity: ActivityItem;
}

export const ActivitySignupCard = ({ activity }: ActivitySignupCardProps) => {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const recruit = isRecruitActivity(activity);

  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<ActivityApplyRole>(
    recruit ? 'creator' : 'participant',
  );
  const [note, setNote] = useState('');

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['activities'] });

  const signupMutation = useMutation({
    mutationFn: () =>
      activitiesApi.signupActivity(activity.id, {
        applyRole: recruit ? role : 'participant',
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success(recruit ? '申请已提交，请等待审核' : '报名成功');
      setOpen(false);
      setNote('');
      refresh();
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, '提交失败，请稍后重试'));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => activitiesApi.cancelActivitySignup(activity.id),
    onSuccess: () => {
      toast.success(recruit ? '已撤回申请' : '已取消报名');
      refresh();
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, '操作失败，请稍后重试'));
    },
  });

  if (activity.status !== 'ongoing') {
    return (
      <div className="activity-signup-bar">
        <span className="text-sm text-[#8a8175]">活动已结束，报名通道关闭</span>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="activity-signup-bar">
        <Loader2 className="size-4 animate-spin text-[#b03a2e]" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="activity-signup-bar">
        <span className="text-sm text-[#6f675c]">
          {recruit ? '登录后即可提交申请' : '登录后即可报名参加'}
        </span>
        <Button asChild size="sm" className="liquid-glass liquid-glass-red rounded-full px-5">
          <Link to={`/login?redirect=/activities`}>
            {recruit ? '登录并申请' : '登录后报名'}
          </Link>
        </Button>
      </div>
    );
  }

  const mine = activity.mySignup;

  if (mine) {
    return (
      <div className="activity-signup-bar activity-signup-done">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1f6b43]">
            <CheckCircle2 className="size-4 shrink-0" />
            {recruit
              ? `已提交${ACTIVITY_APPLY_ROLE_LABELS[mine.applyRole] ?? '申请'}`
              : '已报名'}
          </span>
          {mine.note ? (
            <span className="line-clamp-2 break-words text-xs text-[#7a7165]">
              留言：{mine.note}
            </span>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="rounded-full text-[#9a4a3d] hover:bg-[#9a4a3d]/10"
          disabled={cancelMutation.isPending}
          onClick={() => cancelMutation.mutate()}
        >
          {cancelMutation.isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <XCircle className="size-3.5" />
          )}
          {recruit ? '撤回申请' : '取消报名'}
        </Button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="activity-signup-bar">
        <span className="text-sm text-[#6f675c]">
          {activity.signupCount && activity.signupCount > 0
            ? `已有 ${activity.signupCount} 人${recruit ? '申请' : '报名'}`
            : recruit
              ? '招募中，欢迎提交申请'
              : '报名通道已开启'}
        </span>
        <Button
          type="button"
          size="sm"
          className="liquid-glass liquid-glass-red rounded-full px-5"
          onClick={() => setOpen(true)}
        >
          {recruit ? <UserPlus className="size-4" /> : <Send className="size-4" />}
          {recruit ? '立即申请' : '立即报名'}
        </Button>
      </div>
    );
  }

  return (
    <div className="activity-signup-form liquid-glass rounded-2xl p-4">
      {recruit ? (
        <div className="mb-3">
          <p className="mb-2 text-xs font-medium text-[#5c544a]">申请身份</p>
          <div className="flex flex-wrap gap-2">
            {ROLE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setRole(option)}
                aria-pressed={role === option}
                className={`liquid-glass rounded-full px-4 py-1.5 text-xs transition-all ${
                  role === option
                    ? 'liquid-glass-red font-medium text-white'
                    : 'text-[#5c544a] hover:-translate-y-px'
                }`}
              >
                {ACTIVITY_APPLY_ROLE_LABELS[option]}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <Textarea
        value={note}
        onChange={(event) => setNote(event.target.value.slice(0, 500))}
        rows={3}
        placeholder={
          recruit
            ? '简单介绍自己：笔名、擅长内容、可投入时间等（可选）'
            : '给组织者留言（可选）'
        }
        className="rounded-xl border-white/60 bg-white/55 text-sm backdrop-blur-sm"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-[#9a9084]">{note.length}/500</span>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="liquid-glass rounded-full"
            onClick={() => setOpen(false)}
          >
            取消
          </Button>
          <Button
            type="button"
            size="sm"
            className="liquid-glass liquid-glass-red rounded-full px-5"
            disabled={signupMutation.isPending}
            onClick={() => signupMutation.mutate()}
          >
            {signupMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            {recruit ? '提交申请' : '确认报名'}
          </Button>
        </div>
      </div>
    </div>
  );
};
