import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Snowflake, Sun } from 'lucide-react';
import { THEMES, THEME_LABELS, type ThemeName } from '@shared/api.interface';
import { useTheme } from '@client/src/lib/theme';
import { ChristmasArt } from '@client/src/components/christmas/ChristmasArt';
import { NY_ART } from '@client/src/components/newyear/assets';
import treeArtUrl from '@client/src/assets/christmas/tree.webp';
import { cn } from '@/lib/utils';

interface ThemeToggleProps {
  compact?: boolean;
  className?: string;
}

const THEME_SHORT_LABEL: Record<ThemeName, string> = {
  default: '默认',
  winter: '冬季',
  christmas: '圣诞',
  newyear: '元旦',
};

const THEME_OPTION_META: Record<
  ThemeName,
  { subtitle: string; badge?: string; accentClass: string }
> = {
  default: {
    subtitle: '纯粹纸张质感，黑白编辑部风格',
    accentClass: 'bg-stone-100 text-stone-700',
  },
  winter: {
    subtitle: '轻盈落雪覆盖页面，清冷冬日蓝调',
    accentClass: 'bg-sky-50 text-sky-700',
  },
  christmas: {
    subtitle: '水彩按键插画、礼物雨与雪球',
    badge: '限定',
    accentClass: 'bg-red-50 text-red-700',
  },
  newyear: {
    subtitle: '朱红鎏金、灯笼烟花与新春少女',
    badge: '默认',
    accentClass: 'bg-amber-50 text-red-700',
  },
};

export const ThemeToggle = ({
  compact = false,
  className,
}: ThemeToggleProps) => {
  const { theme, chooseTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const isChristmas = theme === 'christmas';
  const isNewYear = theme === 'newyear';

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | PointerEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (next: ThemeName) => {
    chooseTheme(next);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative inline-block shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`选择主题，当前主题：${THEME_LABELS[theme]}`}
        title={`选择主题（当前：${THEME_LABELS[theme]}）`}
        className={cn(
          'group inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full text-xs transition-all duration-200',
          compact
            ? 'theme-toggle-compact size-10 border border-black/10 p-0'
            : 'px-3 py-1.5',
          isChristmas
            ? 'christmas-theme-toggle bg-[#fbf3e4]/90 text-[#16281f] shadow-[inset_0_0_0_1px_rgba(176,134,62,0.35)] hover:bg-[#f6ead2]'
            : isNewYear
              ? 'ny-theme-toggle bg-[#fff8ec]/95 text-[#8f1722] shadow-[inset_0_0_0_1px_rgba(184,134,47,0.45)]'
              : 'bg-black/[0.04] text-black hover:bg-black/[0.08]',
          open && 'ring-2 ring-black/10',
          className,
        )}
      >
        {isChristmas ? (
          <ChristmasArt art="gift" size={compact ? 28 : 26} delay={120} />
        ) : isNewYear ? (
          <img
            src={NY_ART.lanternRed}
            alt=""
            aria-hidden="true"
            className={cn('w-auto object-contain', compact ? 'h-7' : 'h-5')}
          />
        ) : theme === 'winter' ? (
          <Snowflake className="size-4 text-sky-600" aria-hidden="true" />
        ) : (
          <Sun className="size-4" aria-hidden="true" />
        )}
        {compact ? null : (
          <span className="whitespace-nowrap font-medium">
            {THEME_SHORT_LABEL[theme]}
          </span>
        )}
        <ChevronDown
          className={cn(
            'size-3.5 opacity-60 transition-transform duration-200',
            open && 'rotate-180',
            compact && 'hidden',
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label="选择主题"
          className={cn(
            'absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl p-2 backdrop-blur-xl transition-all',
            isChristmas
              ? 'border border-[#b3121b]/15 bg-[#fffaf3]/95 shadow-[0_24px_60px_-20px_rgba(141,15,22,0.35)]'
              : isNewYear
                ? 'border border-[#b8862f]/35 bg-[#fff8ec]/98 shadow-[0_24px_60px_-20px_rgba(166,27,35,0.35)]'
                : 'border border-black/10 bg-white/95 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.25)]',
          )}
        >
          <div className="flex items-center justify-between px-3 pb-1.5 pt-1.5 text-xs font-medium tracking-wide text-black/45">
            <span>选择主题</span>
            <span className="en-label text-xs uppercase tracking-widest">Theme</span>
          </div>

          <div className="space-y-1">
            {THEMES.map((item) => {
              const active = item === theme;
              const meta = THEME_OPTION_META[item];
              return (
                <button
                  key={item}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => handleSelect(item)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150',
                    active
                      ? isChristmas
                        ? 'bg-[#b3121b]/[0.07]'
                        : isNewYear
                          ? 'bg-[#a61b23]/[0.09]'
                          : 'bg-black/[0.05]'
                      : 'hover:bg-black/[0.04]',
                  )}
                >
                  {item === 'christmas' ? (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#fdf0e6]">
                      <img
                        src={treeArtUrl}
                        alt=""
                        className="h-8 w-auto object-contain drop-shadow-sm"
                        aria-hidden="true"
                      />
                    </span>
                  ) : item === 'newyear' ? (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#fbe9dc]">
                      <img
                        src={NY_ART.lanternRed}
                        alt=""
                        className="h-8 w-auto object-contain"
                        aria-hidden="true"
                      />
                    </span>
                  ) : item === 'winter' ? (
                    <span
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-xl',
                        meta.accentClass,
                      )}
                    >
                      <Snowflake className="size-5" aria-hidden="true" />
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-xl',
                        meta.accentClass,
                      )}
                    >
                      <Sun className="size-5" aria-hidden="true" />
                    </span>
                  )}

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight text-black/90">
                      <span>{THEME_LABELS[item]}</span>
                      {meta.badge ? (
                        <span className="rounded-full bg-gradient-to-r from-[#b3121b] to-[#0f5132] px-1.5 py-0.5 text-xs font-medium leading-none text-white">
                          {meta.badge}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-xs leading-snug text-black/50">
                      {meta.subtitle}
                    </span>
                  </span>

                  {active ? (
                    <Check
                      className={cn(
                        'size-4 shrink-0',
                        isChristmas || isNewYear ? 'text-[#b3121b]' : 'text-black/80',
                      )}
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
};
