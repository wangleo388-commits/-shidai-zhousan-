import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  ACCOUNT_TYPE_LABELS,
  ADMIN_PERMISSION_LABELS,
  USER_STATUS_LABELS,
  type AdminPermission,
  type AdminPermissionGrant,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/src/components/ui/alert-dialog';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';
import {
  PermissionGrantDialog,
  type PermissionTarget,
} from './PermissionGrantDialog';

interface GrantDialogState {
  target: PermissionTarget | null;
  initialPermissions: AdminPermission[];
}

export const PermissionsPanel = () => {
  const queryClient = useQueryClient();
  const [dialogState, setDialogState] = useState<GrantDialogState | null>(null);
  const [revokeTarget, setRevokeTarget] =
    useState<AdminPermissionGrant | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: () => adminApi.listPermissions(),
  });

  const revokeMutation = useMutation({
    mutationFn: (userId: string) => adminApi.revokePermissions(userId),
    retry: false,
    onSuccess: () => {
      toast.success('已收回有限管理员权限');
      setRevokeTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'permissions'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '收回权限失败，请稍后重试'));
    },
  });

  const items: AdminPermissionGrant[] = data?.items ?? [];

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-normal tracking-tight text-black">
            权限总览
          </h2>
          <p className="mt-2 text-sm text-[#6F6F6F]">
            查看当前拥有有限管理员权限的账号、各自权限范围，以及由谁在何时授予。
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          className="rounded-full bg-black px-4 py-2 text-xs text-white transition-transform hover:scale-[1.03]"
          onClick={() =>
            setDialogState({ target: null, initialPermissions: [] })
          }
        >
          授予权限
        </Button>
      </div>

      <div className="mt-6 border-t border-black/10">
        {isLoading ? (
          <ul>
            {Array.from({ length: 4 }).map((_, index) => (
              <li key={index} className="border-b border-black/10 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="mt-2 h-3 w-64" />
                    <Skeleton className="mt-3 h-3 w-80" />
                  </div>
                  <Skeleton className="h-7 w-28 rounded-full" />
                </div>
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="border-l-2 border-black py-6 pl-4">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '权限列表加载失败，请稍后重试')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4 rounded-full border-black/15"
              onClick={() => refetch()}
            >
              <RefreshCw className="size-3.5" />
              重试
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-black/15 px-6 py-14 text-center">
            <p className="font-display text-xl tracking-tight text-black">
              还没有有限管理员
            </p>
            <p className="mt-2 text-sm text-[#6F6F6F]">
              点击「授予权限」，为指定用户勾选可访问的审核模块。
            </p>
          </div>
        ) : (
          <ul>
            {items.map((item: AdminPermissionGrant) => (
              <li
                key={item.userId}
                className="border-b border-black/10 py-5 transition-colors hover:bg-black/[0.02]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="font-medium text-black">
                        {item.nickname}
                      </span>
                      <span className="tnum text-xs text-[#6F6F6F]">
                        @{item.username}
                      </span>
                      <span className="text-xs text-[#6F6F6F]">
                        {ACCOUNT_TYPE_LABELS[item.accountType]} ·{' '}
                        {USER_STATUS_LABELS[item.status]}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.permissions.map((permission: AdminPermission) => (
                        <span
                          key={permission}
                          className="rounded-full border border-black/15 px-2.5 py-0.5 text-xs text-black"
                        >
                          {ADMIN_PERMISSION_LABELS[permission]}
                        </span>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-[#6F6F6F]">
                      由 {item.grantedByName || '—'} 于{' '}
                      {formatDateTime(item.grantedAt)} 授予
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`调整 ${item.nickname} 的权限`}
                      className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                      onClick={() =>
                        setDialogState({
                          target: {
                            id: item.userId,
                            nickname: item.nickname,
                            username: item.username,
                          },
                          initialPermissions: item.permissions,
                        })
                      }
                    >
                      调整权限
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`收回 ${item.nickname} 的权限`}
                      className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                      disabled={revokeMutation.isPending}
                      onClick={() => setRevokeTarget(item)}
                    >
                      收回
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {dialogState ? (
        <PermissionGrantDialog
          key={`${dialogState.target?.id ?? 'choose'}-${dialogState.initialPermissions.join(',')}`}
          target={dialogState.target}
          initialPermissions={dialogState.initialPermissions}
          grants={items}
          onClose={() => setDialogState(null)}
        />
      ) : null}

      <AlertDialog
        open={revokeTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal tracking-tight">
              收回有限管理员权限
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
              {revokeTarget
                ? `收回后，${revokeTarget.nickname}（@${revokeTarget.username}）将立即无法调用后台审核接口，刷新页面后也不再显示后台入口。`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              disabled={revokeMutation.isPending}
              onClick={() => {
                if (revokeTarget) {
                  revokeMutation.mutate(revokeTarget.userId);
                }
              }}
            >
              确认收回
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
