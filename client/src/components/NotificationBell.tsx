import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { notificationsApi } from '@client/src/api';
import { useAuth } from '@client/src/lib/auth';
import { cn } from '@/lib/utils';

function useUnreadCount(enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notifications', 'unread-count', user?.id],
    queryFn: () => notificationsApi.getUnreadCount(),
    enabled: enabled && Boolean(user),
    refetchInterval: 30000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

export function NotificationUnreadBadge({ className }: { className?: string }) {
  const { data } = useUnreadCount(true);
  const count = data?.count ?? 0;
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-full bg-[#c92d33] px-1.5 py-0.5 text-xs font-semibold leading-none text-white',
        className,
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

export function NotificationUnreadDot() {
  const { data } = useUnreadCount(true);
  if ((data?.count ?? 0) <= 0) return null;
  return (
    <span className="absolute right-2 top-2 size-2 rounded-full bg-[#c92d33] ring-2 ring-white" />
  );
}

export const NotificationBell = ({ className }: { className?: string }) => {
  const { data } = useUnreadCount(true);
  const count = data?.count ?? 0;
  return (
    <Link
      to="/notifications"
      aria-label={count > 0 ? `消息通知，${count} 条未读` : '消息通知'}
      title="消息通知"
      className={cn(
        'ny-bell-link relative inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white/75 text-[#6F6F6F] transition-colors hover:text-black',
        className,
      )}
    >
      <Bell className="size-[18px]" />
      {count > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c92d33] px-1 text-xs font-semibold leading-none text-white ring-2 ring-white">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  );
};
