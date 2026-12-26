import type { JournalReprintStamp } from '@shared/api.interface';
import { cn } from '@/lib/utils';

interface ReprintStampProps {
  stamps?: JournalReprintStamp[];
  size?: 'sm' | 'lg';
  className?: string;
}

export const ReprintStamp = ({
  stamps,
  size = 'sm',
  className,
}: ReprintStampProps) => {
  if (!stamps || stamps.length === 0) return null;
  const first = stamps[0];
  const extra = stamps.length > 1 ? ` 等${stamps.length}期` : '';

  return (
    <span
      className={cn(
        'reprint-stamp',
        size === 'lg' && 'reprint-stamp-lg',
        className,
      )}
      title={stamps.map((item) => `《时代周三》第${item.issueNo}期`).join('、')}
    >
      <span className="reprint-stamp-kicker">时代周三 · 转载收录</span>
      <strong>
        第{first.issueNo}期{extra}
      </strong>
    </span>
  );
};
