import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  kicker?: string;
  title: string;
  titleEn?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export const PageHeader = ({
  kicker,
  title,
  titleEn,
  description,
  actions,
  className,
}: PageHeaderProps) => {
  return (
    <header
      className={cn(
        'flex flex-wrap items-end justify-between gap-6 border-b border-black/10 pb-8',
        className,
      )}
    >
      <div>
        {kicker ? <p className="eyebrow">{kicker}</p> : null}
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight text-black sm:text-5xl">
          {title}
          {titleEn ? (
            <span className="ml-3 inline-block align-baseline text-[11px] font-medium uppercase tracking-[0.12em] text-[#6F6F6F] sm:text-xs">
              {titleEn}
            </span>
          ) : null}
        </h1>
        {description ? (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#6F6F6F]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
};
