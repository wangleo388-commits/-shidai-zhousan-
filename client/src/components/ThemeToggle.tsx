import { Snowflake, Sun } from 'lucide-react';
import { THEME_LABELS } from '@shared/api.interface';
import { useTheme } from '@client/src/lib/theme';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

export const ThemeToggle = ({
  compact = false,
  className,
}: ThemeToggleProps) => {
  const { theme, toggleTheme } = useTheme();
  const isWinter = theme === 'winter';
  const nextTheme = isWinter ? 'default' : 'winter';
  const Icon = isWinter ? Snowflake : Sun;
  const label = isWinter ? '冬季' : '默认';
  const englishLabel = isWinter ? 'Winter' : 'Default';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`当前主题：${THEME_LABELS[theme]}，点击切换到${THEME_LABELS[nextTheme]}`}
      title={`当前主题：${THEME_LABELS[theme]}，点击切换到${THEME_LABELS[nextTheme]}`}
      className={cn(
        'group inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-black/15 text-xs text-black transition-[color,background-color,transform,border-color] duration-200 hover:bg-black/5 active:scale-95',
        compact ? 'size-10 p-0' : 'px-3 py-2',
        className,
      )}
    >
      <Icon
        className="size-4 transition-transform duration-300 group-hover:rotate-12"
        aria-hidden="true"
      />
      {compact ? null : (
        <span className="whitespace-nowrap">
          {label}
          <span className="en-label ml-1.5 hidden lg:inline">{englishLabel}</span>
        </span>
      )}
    </button>
  );
};
