import { Gift, Snowflake, Sun } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { THEME_LABELS, type ThemeName } from '@shared/api.interface';
import { useTheme } from '@client/src/lib/theme';
import { ChristmasArt } from '@client/src/components/christmas/ChristmasArt';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

const NEXT_THEME: Record<ThemeName, ThemeName> = {
  default: 'winter',
  winter: 'christmas',
  christmas: 'default',
};

const THEME_ICON: Record<ThemeName, LucideIcon> = {
  default: Sun,
  winter: Snowflake,
  christmas: Gift,
};

const THEME_SHORT_LABEL: Record<ThemeName, string> = {
  default: '默认',
  winter: '冬季',
  christmas: '圣诞',
};

const THEME_SHORT_EN: Record<ThemeName, string> = {
  default: 'Default',
  winter: 'Winter',
  christmas: 'Christmas',
};

export const ThemeToggle = ({
  compact = false,
  className,
}: ThemeToggleProps) => {
  const { theme, toggleTheme } = useTheme();
  const nextTheme = NEXT_THEME[theme];
  const Icon = THEME_ICON[theme];
  const label = THEME_SHORT_LABEL[theme];
  const englishLabel = THEME_SHORT_EN[theme];
  const isChristmas = theme === 'christmas';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`当前主题：${THEME_LABELS[theme]}，点击切换到${THEME_LABELS[nextTheme]}`}
      title={`当前主题：${THEME_LABELS[theme]}，点击切换到${THEME_LABELS[nextTheme]}`}
      className={cn(
        'group inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-black/15 text-xs text-black transition-[color,background-color,transform,border-color] duration-200 hover:bg-black/5 active:scale-95',
        compact ? 'size-10 p-0' : 'px-3 py-2',
        isChristmas && 'christmas-theme-toggle',
        className,
      )}
    >
      {isChristmas ? (
        <ChristmasArt art="gift" size={32} delay={120} />
      ) : (
        <Icon
          className="size-4 transition-transform duration-300 group-hover:rotate-12"
          aria-hidden="true"
        />
      )}
      {compact ? null : (
        <span className="whitespace-nowrap">
          {label}
          <span className="en-label ml-1.5 hidden lg:inline">{englishLabel}</span>
        </span>
      )}
    </button>
  );
};
