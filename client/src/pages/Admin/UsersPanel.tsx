import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import {
  ACCOUNT_TYPE_LABELS,
  ADMIN_PERMISSION_LABELS,
  USER_ROLE_LABELS,
  USER_STATUSES,
  USER_STATUS_LABELS,
  isAccountType,
  type AccountType,
  type AdminPermission,
  type AdminPermissionGrant,
  type AdminUserItem,
  type AdminUserQuery,
  type LoginRecordItem,
  type UserStatus,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';
import {
  PermissionGrantDialog,
  type PermissionTarget,
} from './PermissionGrantDialog';

const PAGE_SIZE = 10;
const LOGIN_REDIRECT = '/login?redirect=%2Fadmin';

interface HttpErrorShape {
  response?: { status?: number };
}

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  const shape = error as HttpErrorShape;
  return typeof shape.response?.status === 'number'
    ? shape.response.status
    : undefined;
};

interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  label: string;
}

const Pagination = ({ page, totalPages, onChange, label }: PaginationProps) => (
  <nav className="mt-8 flex items-center justify-center gap-3" aria-label={label}>
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="rounded-full border-black/15 px-4 py-1.5 text-xs"
      disabled={page <= 1}
      onClick={() => onChange(page - 1)}
    >
      上一页
    </Button>
    <span className="tnum text-xs text-[#6F6F6F]">
      第 {page} / {totalPages} 页
    </span>
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="rounded-full border-black/15 px-4 py-1.5 text-xs"
      disabled={page >= totalPages}
      onClick={() => onChange(page + 1)}
    >
      下一页
    </Button>
  </nav>
);

interface StatusOption {
  value: UserStatus | '';
  label: string;
}

const STATUS_OPTIONS: StatusOption[] = [
  { value: '', label: '全部' },
  ...USER_STATUSES.map((status: UserStatus) => ({
    value: status,
    label: USER_STATUS_LABELS[status],
  })),
];

const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(6, '新密码至少 6 位')
    .max(32, '新密码最多 32 位'),
});

type ResetPasswordValues = z.input<typeof resetPasswordSchema>;

interface ResetPasswordDialogProps {
  user: AdminUserItem;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: (newPassword: string) => void;
}

const ResetPasswordDialog = ({
  user,
  isPending,
  onCancel,
  onConfirm,
}: ResetPasswordDialogProps) => {
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: '' },
  });

  const onSubmit: SubmitHandler<ResetPasswordValues> = (values) => {
    onConfirm(values.newPassword);
  };

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <DialogContent className="rounded-lg shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-normal tracking-tight">
            重置密码
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            为 {user.nickname}（@{user.username}）设置一个新密码，请通过可靠方式告知本人。
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              control={form.control}
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    新密码{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      autoComplete="off"
                      maxLength={32}
                      placeholder="6-32 位"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-black/15"
                disabled={isPending}
                onClick={onCancel}
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {isPending ? '提交中…' : '确认重置'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

interface LoginRecordsDialogProps {
  userId: string;
  open: boolean;
  onClose: () => void;
}

const LoginRecordsDialog = ({
  userId,
  open,
  onClose,
}: LoginRecordsDialogProps) => {
  const [page, setPage] = useState<number>(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'login-records', userId, page],
    queryFn: () =>
      adminApi.listLoginRecords(userId, { page, pageSize: PAGE_SIZE }),
    enabled: open && Boolean(userId),
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className="max-w-2xl rounded-lg shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-normal tracking-tight">
            登录记录
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            该账号最近的登录尝试，包含失败原因与设备信息。
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto pr-1">
          {isLoading ? (
            <ul className="border-t border-black/10">
              {Array.from({ length: 4 }).map((_, index) => (
                <li key={index} className="border-b border-black/10 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-3 w-14" />
                  </div>
                  <Skeleton className="mt-2 h-3 w-2/3" />
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="border-l-2 border-black py-4 pl-4">
              <p className="text-sm text-black">
                {getApiErrorMessage(error, '登录记录加载失败，请稍后重试')}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 rounded-full border-black/15"
                onClick={() => refetch()}
              >
                <RefreshCw className="size-3.5" />
                重试
              </Button>
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#6F6F6F]">
              暂无登录记录
            </p>
          ) : (
            <ul className="border-t border-black/10">
              {items.map((record: LoginRecordItem) => (
                <li key={record.id} className="border-b border-black/10 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="tnum text-xs text-black">
                      {formatDateTime(record.createdAt)}
                    </span>
                    <span
                      className={cn(
                        'text-xs',
                        record.success
                          ? 'font-medium text-black'
                          : 'text-[#6F6F6F]',
                      )}
                    >
                      {record.success
                        ? '成功'
                        : `失败${record.reason ? `：${record.reason}` : ''}`}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                    <span className="tnum shrink-0">{record.ip || '未知 IP'}</span>
                    <span
                      className="min-w-0 max-w-full truncate"
                      title={record.userAgent}
                    >
                      {record.userAgent || '未知设备'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!isLoading && !isError && total > PAGE_SIZE ? (
          <Pagination
            page={page}
            totalPages={totalPages}
            onChange={setPage}
            label="登录记录分页"
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
};

export const UsersPanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [page, setPage] = useState<number>(1);
  const [searchInput, setSearchInput] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');
  const [accountTypeFilter, setAccountTypeFilter] = useState<AccountType | ''>(
    '',
  );
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<AdminUserItem | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUserItem | null>(null);
  const [loginTarget, setLoginTarget] = useState<AdminUserItem | null>(null);
  const [permissionDialog, setPermissionDialog] = useState<{
    target: PermissionTarget;
    initial: AdminPermission[];
  } | null>(null);
  const [revokePermissionTarget, setRevokePermissionTarget] =
    useState<AdminPermissionGrant | null>(null);

  const query: AdminUserQuery = {
    page,
    pageSize: PAGE_SIZE,
    ...(search ? { search } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(accountTypeFilter ? { accountType: accountTypeFilter } : {}),
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'admin',
      'users',
      { search, status: statusFilter, accountType: accountTypeFilter, page },
    ],
    queryFn: () => adminApi.listUsers(query),
  });

  const permissionsQuery = useQuery({
    queryKey: ['admin', 'permissions'],
    queryFn: () => adminApi.listPermissions(),
  });

  const permissionMap = useMemo(() => {
    const map = new Map<string, AdminPermissionGrant>();
    for (const grant of permissionsQuery.data?.items ?? []) {
      map.set(grant.userId, grant);
    }
    return map;
  }, [permissionsQuery.data]);

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    if (getErrorStatus(error) === 401) {
      logout();
      navigate(LOGIN_REDIRECT);
    }
  }, [error, logout, navigate]);

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: 'approved' | 'banned' }) =>
      adminApi.updateUserStatus(input.id, { status: input.status }),
    retry: false,
    onMutate: (input: { id: string; status: 'approved' | 'banned' }) => {
      setPendingId(input.id);
    },
    onSuccess: (_result, input) => {
      toast.success(input.status === 'banned' ? '用户已封禁' : '用户已解封');
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(LOGIN_REDIRECT);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '操作失败，请稍后重试'));
    },
    onSettled: () => {
      setPendingId(null);
    },
  });

  const resetMutation = useMutation({
    mutationFn: (input: { id: string; newPassword: string }) =>
      adminApi.resetUserPassword(input.id, {
        newPassword: input.newPassword,
      }),
    retry: false,
    onSuccess: () => {
      toast.success('密码已重置');
      setResetTarget(null);
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(LOGIN_REDIRECT);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '重置密码失败，请稍后重试'));
    },
  });

  const revokePermissionMutation = useMutation({
    mutationFn: (userId: string) => adminApi.revokePermissions(userId),
    retry: false,
    onSuccess: () => {
      toast.success('已收回有限管理员权限');
      setRevokePermissionTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'permissions'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(LOGIN_REDIRECT);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '收回权限失败，请稍后重试'));
    },
  });

  const applySearch = (): void => {
    setSearch(searchInput.trim());
    setPage(1);
  };

  const handleAccountTypeChange = (value: string): void => {
    setAccountTypeFilter(isAccountType(value) ? value : '');
    setPage(1);
  };

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-normal tracking-tight text-black">
          用户管理
        </h2>
        {!isLoading && !isError ? (
          <span className="tnum text-xs text-[#6F6F6F]">共 {total} 人</span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[#6F6F6F]">
        搜索与筛选全部用户，可封禁 / 解封、重置密码、查看登录记录，并为普通用户分配或收回有限管理员审核权限。
      </p>

      <div className="mt-6 space-y-4">
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            applySearch();
          }}
        >
          <Input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="搜索用户名 / 显示名 / 邮箱"
            aria-label="搜索用户名 / 显示名 / 邮箱"
            className="w-full rounded-lg border-black/15 bg-white sm:w-72"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
          >
            查询
          </Button>
        </form>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div
            className="flex flex-wrap gap-5 border-b border-black/10"
            role="group"
            aria-label="按状态筛选用户"
          >
            {STATUS_OPTIONS.map((option: StatusOption) => {
              const selected = statusFilter === option.value;
              return (
                <button
                  key={option.value || 'all'}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setStatusFilter(option.value);
                    setPage(1);
                  }}
                  className={cn(
                    '-mb-px border-b-2 pb-2.5 text-sm whitespace-nowrap transition-colors',
                    selected
                      ? 'border-black text-black'
                      : 'border-transparent text-[#6F6F6F] hover:text-black',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <Select
            value={accountTypeFilter}
            onValueChange={handleAccountTypeChange}
          >
            <SelectTrigger
              id="users-account-type"
              aria-label="按账户类型筛选"
              className="w-36 rounded-lg border-black/15 bg-white"
            >
              <SelectValue placeholder="全部账户" />
            </SelectTrigger>
            <SelectContent className="rounded-lg">
              <SelectItem value="">全部账户</SelectItem>
              <SelectItem value="browse">
                {ACCOUNT_TYPE_LABELS.browse}
              </SelectItem>
              <SelectItem value="creator">
                {ACCOUNT_TYPE_LABELS.creator}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-6 border-t border-black/10">
        {isLoading ? (
          <ul>
            {Array.from({ length: 5 }).map((_, index) => (
              <li key={index} className="border-b border-black/10 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="mt-2 h-3 w-64" />
                  </div>
                  <Skeleton className="h-7 w-40 rounded-full" />
                </div>
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="border-l-2 border-black py-6 pl-4">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '用户加载失败，请稍后重试')}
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
              没有符合条件的用户
            </p>
            <p className="mt-2 text-sm text-[#6F6F6F]">
              调整搜索关键词或筛选条件后再试。
            </p>
          </div>
        ) : (
          <ul>
            {items.map((item: AdminUserItem) => {
              const isPending = pendingId === item.id;
              const isBanned = item.status === 'banned';
              const grant = permissionMap.get(item.id);
              return (
                <li
                  key={item.id}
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
                        <span
                          className={cn(
                            'text-xs',
                            isBanned
                              ? 'font-medium text-black'
                              : 'text-[#6F6F6F]',
                          )}
                        >
                          {USER_STATUS_LABELS[item.status]}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                        <span className="break-all">
                          {item.email || '未填写'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{ACCOUNT_TYPE_LABELS[item.accountType]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{USER_ROLE_LABELS[item.role]}</span>
                        {grant ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              有限管理员：
                              {grant.permissions
                                .map(
                                  (permission: AdminPermission) =>
                                    ADMIN_PERMISSION_LABELS[permission],
                                )
                                .join('、')}
                            </span>
                          </>
                        ) : null}
                        <span aria-hidden="true">·</span>
                        <span className="tnum">{item.articleCount} 篇文章</span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          邀请码 {item.inviteCode || '未记录'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tnum">
                          {formatDateTime(item.createdAt)} 注册
                        </span>
                      </div>
                      {item.status === 'rejected' && item.rejectReason ? (
                        <p className="mt-2 text-xs text-[#6F6F6F]">
                          驳回理由：{item.rejectReason}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {item.role !== 'admin' ? (
                        isBanned ? (
                          <Button
                            type="button"
                            size="sm"
                            aria-label={`解封 ${item.nickname}`}
                            className="rounded-full bg-black px-4 py-1.5 text-xs text-white transition-transform hover:scale-[1.03]"
                            disabled={isPending}
                            onClick={() =>
                              statusMutation.mutate({
                                id: item.id,
                                status: 'approved',
                              })
                            }
                          >
                            解封
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`封禁 ${item.nickname}`}
                            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                            disabled={isPending}
                            onClick={() => setBanTarget(item)}
                          >
                            封禁
                          </Button>
                        )
                      ) : null}
                      {item.role !== 'admin' ? (
                        grant ? (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`调整 ${item.nickname} 的有限管理员权限`}
                              className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                              onClick={() =>
                                setPermissionDialog({
                                  target: {
                                    id: item.id,
                                    nickname: item.nickname,
                                    username: item.username,
                                  },
                                  initial: grant.permissions,
                                })
                              }
                            >
                              调整权限
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              aria-label={`收回 ${item.nickname} 的有限管理员权限`}
                              className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                              disabled={revokePermissionMutation.isPending}
                              onClick={() => setRevokePermissionTarget(grant)}
                            >
                              收回权限
                            </Button>
                          </>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`为 ${item.nickname} 授予有限管理员权限`}
                            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                            onClick={() =>
                              setPermissionDialog({
                                target: {
                                  id: item.id,
                                  nickname: item.nickname,
                                  username: item.username,
                                },
                                initial: [],
                              })
                            }
                          >
                            授予权限
                          </Button>
                        )
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`重置 ${item.nickname} 的密码`}
                        className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                        disabled={isPending}
                        onClick={() => setResetTarget(item)}
                      >
                        重置密码
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-label={`查看 ${item.nickname} 的登录记录`}
                        className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                        onClick={() => setLoginTarget(item)}
                      >
                        登录记录
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {!isLoading && !isError && total > PAGE_SIZE ? (
        <Pagination
          page={page}
          totalPages={totalPages}
          onChange={setPage}
          label="用户分页"
        />
      ) : null}

      <AlertDialog
        open={banTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setBanTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal tracking-tight">
              封禁用户
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
              {banTarget
                ? `封禁后，${banTarget.nickname}（@${banTarget.username}）将无法登录，其文章也不再公开展示。`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              disabled={statusMutation.isPending}
              onClick={() => {
                if (banTarget) {
                  statusMutation.mutate({
                    id: banTarget.id,
                    status: 'banned',
                  });
                }
              }}
            >
              确认封禁
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {resetTarget ? (
        <ResetPasswordDialog
          user={resetTarget}
          isPending={resetMutation.isPending}
          onCancel={() => setResetTarget(null)}
          onConfirm={(newPassword) =>
            resetMutation.mutate({ id: resetTarget.id, newPassword })
          }
        />
      ) : null}

      <LoginRecordsDialog
        key={loginTarget?.id ?? 'none'}
        userId={loginTarget?.id ?? ''}
        open={loginTarget !== null}
        onClose={() => setLoginTarget(null)}
      />

      {permissionDialog ? (
        <PermissionGrantDialog
          key={`${permissionDialog.target.id}-${permissionDialog.initial.join(',')}`}
          target={permissionDialog.target}
          initialPermissions={permissionDialog.initial}
          onClose={() => setPermissionDialog(null)}
        />
      ) : null}

      <AlertDialog
        open={revokePermissionTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setRevokePermissionTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal tracking-tight">
              收回有限管理员权限
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
              {revokePermissionTarget
                ? `收回后，${revokePermissionTarget.nickname}（@${revokePermissionTarget.username}）将立即无法调用后台审核接口，刷新页面后也不再显示后台入口。`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              disabled={revokePermissionMutation.isPending}
              onClick={() => {
                if (revokePermissionTarget) {
                  revokePermissionMutation.mutate(
                    revokePermissionTarget.userId,
                  );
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
