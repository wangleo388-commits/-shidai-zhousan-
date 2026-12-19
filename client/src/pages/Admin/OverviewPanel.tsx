import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import type { AdminOverviewResponse } from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';

interface StatCell {
  label: string;
  value: number;
}

export const OverviewPanel = () => {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminApi.getOverview(),
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 border-l border-t border-black/10 sm:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="border-b border-r border-black/10 p-6">
            <Skeleton className="h-9 w-16" />
            <Skeleton className="mt-3 h-4 w-24" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div>
        <p className="text-sm text-[#6F6F6F]">
          {getApiErrorMessage(error, '概览数据加载失败')}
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
    );
  }

  const cells: StatCell[] = [
    { label: '用户总数', value: data.userTotal },
    { label: '待审注册', value: data.pendingUsers },
    { label: '文章总数', value: data.articleTotal },
    { label: '待审文章', value: data.pendingArticles },
    { label: '子刊总数', value: data.subjournalTotal },
    { label: '今日浏览量', value: data.todayViews },
  ];

  return (
    <div>
      <div className="grid grid-cols-2 border-l border-t border-black/10 sm:grid-cols-3">
        {cells.map((cell) => (
          <div
            key={cell.label}
            className="border-b border-r border-black/10 p-6"
          >
            <p className="font-display tnum text-4xl font-normal leading-none">
              {cell.value}
            </p>
            <p className="mt-3 text-sm text-[#6F6F6F]">{cell.label}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-xs text-[#6F6F6F]">
        待审子刊 {data.pendingSubjournals} 本；今日浏览量按同一会话/IP 去重统计。
      </p>
    </div>
  );
};
