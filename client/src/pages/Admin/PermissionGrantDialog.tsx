import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import {
  ACCOUNT_TYPE_LABELS,
  ADMIN_PERMISSIONS,
  ADMIN_PERMISSION_LABELS,
  USER_STATUS_LABELS,
  type AdminPermission,
  type AdminPermissionGrant,
  type AdminUserItem,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Checkbox } from '@client/src/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';

export interface PermissionTarget {
  id: string;
  nickname: string;
  username: string;
}

interface PermissionGrantDialogProps {
  target?: PermissionTarget | null;
  initialPermissions: AdminPermission[];
  grants?: AdminPermissionGrant[];
  onClose: () => void;
}

export const PermissionGrantDialog = ({
  target,
  initialPermissions,
  grants = [],
  onClose,
}: PermissionGrantDialogProps) => {
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<PermissionTarget | null>(
    target ?? null,
  );
  const [permissions, setPermissions] =
    useState<AdminPermission[]>(initialPermissions);
  const [searchInput, setSearchInput] = useState<string>('');
  const [search, setSearch] = useState<string>('');

  const needsPicker = !target && selectedUser === null;
  const usersQuery = useQuery({
    queryKey: ['admin', 'users-for-permission', search],
    queryFn: () =>
      adminApi.listUsers({
        ...(search ? { search } : {}),
        page: 1,
        pageSize: 20,
      }),
    enabled: needsPicker,
  });

  const saveMutation = useMutation({
    mutationFn: (input: { userId: string; permissions: AdminPermission[] }) =>
      adminApi.updatePermissions(input.userId, {
        permissions: input.permissions,
      }),
    retry: false,
    onSuccess: () => {
      toast.success(target ? '管理员权限已更新' : '有限管理员权限已保存');
      queryClient.invalidateQueries({ queryKey: ['admin', 'permissions'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      onClose();
    },
    onError: (error: unknown) => {
      toast.error(getApiErrorMessage(error, '保存权限失败，请稍后重试'));
    },
  });

  const chooseUser = (user: AdminUserItem): void => {
    setSelectedUser({
      id: user.id,
      nickname: user.nickname,
      username: user.username,
    });
    const existing = grants.find((grant) => grant.userId === user.id);
    setPermissions(existing ? existing.permissions : []);
  };

  const togglePermission = (
    permission: AdminPermission,
    checked: boolean,
  ): void => {
    setPermissions((previous) => {
      if (checked) {
        return ADMIN_PERMISSIONS.filter(
          (item) => item === permission || previous.includes(item),
        );
      }
      return previous.filter((item) => item !== permission);
    });
  };

  const users: AdminUserItem[] = usersQuery.data?.items ?? [];

  return (
    <Dialog
      open
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className="rounded-lg shadow-none sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-normal tracking-tight">
            分配有限管理员权限
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            {target
              ? `为 ${target.nickname}（@${target.username}）调整可访问的后台审核模块。`
              : '选择一位普通用户并勾选其可访问的审核模块。超级管理员账号不可在此分配或修改。'}
          </DialogDescription>
        </DialogHeader>

        {needsPicker ? (
          <div className="space-y-4">
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setSearch(searchInput.trim());
              }}
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6F6F6F]"
                  aria-hidden="true"
                />
                <Input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="搜索昵称 / 用户名 / 邮箱"
                  aria-label="搜索要授权的用户"
                  className="h-9 rounded-lg border-black/15 bg-white pl-9"
                />
              </div>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                className="rounded-full border-black/15 px-4 py-1.5 text-xs"
              >
                搜索
              </Button>
            </form>

            <div className="max-h-72 overflow-y-auto rounded-lg border border-black/10">
              {usersQuery.isLoading ? (
                <div className="space-y-3 p-4">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="mt-2 h-3 w-48" />
                      </div>
                      <Skeleton className="h-7 w-16 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : usersQuery.isError ? (
                <div className="p-4">
                  <p className="text-sm text-black">
                    {getApiErrorMessage(usersQuery.error, '用户列表加载失败')}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3 rounded-full border-black/15"
                    onClick={() => usersQuery.refetch()}
                  >
                    重试
                  </Button>
                </div>
              ) : users.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-[#6F6F6F]">
                  没有符合条件的用户
                </p>
              ) : (
                <ul>
                  {users.map((user: AdminUserItem) => {
                    const isAdmin = user.role === 'admin';
                    return (
                      <li
                        key={user.id}
                        className="flex items-center justify-between gap-3 border-b border-black/10 px-4 py-3 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <span className="text-sm font-medium text-black">
                              {user.nickname}
                            </span>
                            <span className="tnum text-xs text-[#6F6F6F]">
                              @{user.username}
                            </span>
                            {isAdmin ? (
                              <span className="text-xs text-[#6F6F6F]">
                                超级管理员不可分配
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-[#6F6F6F]">
                            {ACCOUNT_TYPE_LABELS[user.accountType]} ·{' '}
                            {USER_STATUS_LABELS[user.status]}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`选择 ${user.nickname} 分配权限`}
                          className="shrink-0 rounded-full border-black/15 px-3 py-1.5 text-xs"
                          disabled={isAdmin}
                          onClick={() => chooseUser(user)}
                        >
                          选择
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {selectedUser ? (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-black/10 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-black">
                    {selectedUser.nickname}
                  </p>
                  <p className="tnum mt-0.5 text-xs text-[#6F6F6F]">
                    @{selectedUser.username}
                  </p>
                </div>
                {!target ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="shrink-0 rounded-full border-black/15 px-3 py-1.5 text-xs"
                    onClick={() => {
                      setSelectedUser(null);
                      setPermissions([]);
                    }}
                  >
                    更换用户
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-3 rounded-lg border border-black/10 p-4">
              {ADMIN_PERMISSIONS.map((permission: AdminPermission) => {
                const checked = permissions.includes(permission);
                const checkboxId = `permission-${permission}`;
                return (
                  <div key={permission} className="flex items-center gap-3">
                    <Checkbox
                      id={checkboxId}
                      checked={checked}
                      onCheckedChange={(value) =>
                        togglePermission(permission, value === true)
                      }
                    />
                    <label
                      htmlFor={checkboxId}
                      className="cursor-pointer text-sm text-black"
                    >
                      {ADMIN_PERMISSION_LABELS[permission]}
                    </label>
                  </div>
                );
              })}
            </div>
            <p className="text-xs leading-relaxed text-[#6F6F6F]">
              至少勾选一项权限；需要收回全部权限时，请使用权限总览或用户管理中的「收回」操作。
            </p>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="rounded-full border-black/15"
            disabled={saveMutation.isPending}
            onClick={onClose}
          >
            取消
          </Button>
          <Button
            type="button"
            disabled={
              !selectedUser ||
              permissions.length === 0 ||
              saveMutation.isPending
            }
            className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
            onClick={() => {
              if (!selectedUser) return;
              saveMutation.mutate({
                userId: selectedUser.id,
                permissions,
              });
            }}
          >
            {saveMutation.isPending ? '保存中…' : '保存权限'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
