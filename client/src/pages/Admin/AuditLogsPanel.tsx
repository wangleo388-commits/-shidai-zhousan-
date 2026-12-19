import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import {
  ADMIN_ACTOR_ROLE_LABELS,
  AUDIT_ACTIONS,
  AUDIT_ACTION_LABELS,
  AUDIT_MODULES,
  AUDIT_MODULE_LABELS,
  isAuditModule,
  type AdminAuditLogItem,
  type AuditModule,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';

const PAGE_SIZE = 15;
type ModuleFilter = AuditModule | 'all';

export const AuditLogsPanel = () => {
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('all');
  const [page, setPage] = useState<number>(1);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'audit-logs', { module: moduleFilter, page }],
    queryFn: () =>
      adminApi.listAuditLogs({
        ...(moduleFilter === 'all' ? {} : { module: moduleFilter }),
        page,
        pageSize: PAGE_SIZE,
      }),
  });

  const items: AdminAuditLogItem[] = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-normal tracking-tight text-black">
          审计记录
        </h2>
        {!isLoading && !isError ? (
          <span className="tnum text-xs text-[#6F6F6F]">共 {total} 条</span>
        ) : null}
      </div>
      <p className="mt-2 text-sm text-[#6F6F6F]">
        记录审核与权限操作：谁在什么时候、对哪条内容、通过还是驳回，以及填写理由。
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Select
          value={moduleFilter}
          onValueChange={(value: string) => {
            if (value === 'all' || isAuditModule(value)) {
              setModuleFilter(value);
              setPage(1);
            }
          }}
        >
          <SelectTrigger
            className="w-40 rounded-lg border-black/15 bg-white"
            aria-label="按模块筛选审计记录"
          >
            <SelectValue placeholder="全部模块" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部模块</SelectItem>
            {AUDIT_MODULES.map((module: AuditModule) => (
              <SelectItem key={module} value={module}>
                {AUDIT_MODULE_LABELS[module]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-[#6F6F6F]">
          {AUDIT_ACTIONS.map((action) => AUDIT_ACTION_LABELS[action]).join(
            ' / ',
          )}
        </span>
      </div>

      <div className="mt-6 border-t border-black/10">
        {isLoading ? (
          <ul>
            {Array.from({ length: 5 }).map((_, index) => (
              <li key={index} className="border-b border-black/10 py-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <Skeleton className="h-3 w-56" />
                    <Skeleton className="mt-2 h-4 w-2/3" />
                    <Skeleton className="mt-2 h-3 w-48" />
                  </div>
                  <Skeleton className="h-3 w-32" />
                </div>
              </li>
            ))}
          </ul>
        ) : isError ? (
          <div className="border-l-2 border-black py-6 pl-4">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '审计记录加载失败，请稍后重试')}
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
              暂无审计记录
            </p>
            <p className="mt-2 text-sm text-[#6F6F6F]">
              审核注册、文章、子刊，管理评论或分配权限后会留下记录。
            </p>
          </div>
        ) : (
          <ul>
            {items.map((item: AdminAuditLogItem) => (
              <li
                key={item.id}
                className="border-b border-black/10 py-4 transition-colors hover:bg-black/[0.02]"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span className="font-medium text-black">
                        {item.actorName || '—'}
                      </span>
                      <span className="text-[#6F6F6F]">
                        {ADMIN_ACTOR_ROLE_LABELS[item.actorRole]}
                      </span>
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        ·
                      </span>
                      <span className="text-[#6F6F6F]">
                        {AUDIT_MODULE_LABELS[item.module]}
                      </span>
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        ·
                      </span>
                      <span className="font-medium text-black">
                        {AUDIT_ACTION_LABELS[item.action]}
                      </span>
                    </div>
                    <p className="mt-1.5 break-words text-sm leading-relaxed text-black">
                      {item.targetTitle || '—'}
                    </p>
                    {item.reason ? (
                      <p className="mt-1 break-words text-xs leading-relaxed text-[#6F6F6F]">
                        理由：{item.reason}
                      </p>
                    ) : null}
                  </div>
                  <span className="tnum shrink-0 text-xs text-[#6F6F6F]">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!isLoading && !isError && total > PAGE_SIZE ? (
        <nav
          className="mt-8 flex items-center justify-center gap-3"
          aria-label="审计记录分页"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full border-black/15 px-4 py-1.5 text-xs"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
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
            onClick={() => setPage(page + 1)}
          >
            下一页
          </Button>
        </nav>
      ) : null}
    </div>
  );
};
