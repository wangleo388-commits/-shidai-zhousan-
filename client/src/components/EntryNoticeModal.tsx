import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Gift, Snowflake } from 'lucide-react';
import type { EntryNotice } from '@shared/api.interface';
import { formatDateTime } from '@client/src/lib/format';
import { useSiteSettings } from '@client/src/lib/site-settings';
import { useTheme } from '@client/src/lib/theme';
import santaPortraitUrl from '@client/src/assets/christmas/santa.webp';

const ENTRY_NOTICE_ACK_KEY = 'shidai_zhousan_entry_notice_ack';

function buildNoticeAckToken(notice: EntryNotice): string {
  return `v${notice.version}:${notice.updatedAt ?? ''}`;
}

function readAckToken(): string | null {
  try {
    return window.localStorage.getItem(ENTRY_NOTICE_ACK_KEY);
  } catch {
    return null;
  }
}

function storeAckToken(token: string): void {
  try {
    window.localStorage.setItem(ENTRY_NOTICE_ACK_KEY, token);
  } catch {
    // 浏览器禁用本地存储时仅在当前会话内生效
  }
}

interface EntryNoticeDialogViewProps {
  notice: EntryNotice;
  siteName: string;
  preview?: boolean;
  onAcknowledge: () => void;
}

export const EntryNoticeDialogView = ({
  notice,
  siteName,
  preview = false,
  onAcknowledge,
}: EntryNoticeDialogViewProps) => {
  const { theme } = useTheme();
  const isChristmas = theme === 'christmas';
  const paragraphs = notice.content
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-notice-title"
      className="editorial-notice-backdrop fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6"
    >
      <div
        className={`editorial-notice-panel relative flex max-h-[88svh] w-full max-w-xl flex-col overflow-hidden rounded-2xl${
          isChristmas ? ' christmas-santa-panel' : ''
        }`}
      >
        {isChristmas ? (
          <div aria-hidden="true" className="christmas-santa-ribbon" />
        ) : (
          <div
            aria-hidden="true"
            className="h-[2px] w-full bg-gradient-to-r from-transparent via-[var(--foreground)]/35 to-transparent"
          />
        )}

        <div className="flex items-center justify-between gap-3 px-7 pt-6 sm:px-9 sm:pt-7">
          <p className={`eyebrow${isChristmas ? ' text-[var(--primary)]' : ''}`}>
            {isChristmas ? "Santa's Letter · 圣诞老人寄语" : 'Required Reading · 入站必读'}
          </p>
          <div className="flex items-center gap-2">
            {preview ? (
              <span className="rounded-full border border-black/15 px-2.5 py-0.5 text-xs tracking-[0.1em] text-[#6F6F6F]">
                预览模式
              </span>
            ) : null}
            <span className="tnum rounded-full border border-black/10 bg-black/[0.03] px-2.5 py-0.5 text-xs tracking-[0.08em] text-[#6F6F6F]">
              v{Math.max(notice.version, 1)}
            </span>
          </div>
        </div>

        {isChristmas ? (
          <div className="px-7 pt-5 sm:px-9">
            <div className="flex items-center gap-3 sm:gap-4">
              <img
                src={santaPortraitUrl}
                alt="圣诞老人"
                className="christmas-santa-portrait"
              />
              <div className="christmas-santa-bubble relative min-w-0 flex-1 px-4 py-3 sm:px-5 sm:py-4">
                <h2
                  id="entry-notice-title"
                  className="font-display text-2xl font-normal leading-snug tracking-tight text-black sm:text-3xl"
                >
                  {notice.title || '圣诞老人托我给你带句话'}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
                  <span className="inline-flex items-center gap-1">
                    <Snowflake className="size-3" aria-hidden="true" />
                    {siteName}
                  </span>
                  {notice.updatedAt ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tnum">更新于 {formatDateTime(notice.updatedAt)}</span>
                    </>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="mt-5 h-px w-full bg-black/10" />
          </div>
        ) : (
          <div className="px-7 pt-5 sm:px-9">
            <h2
              id="entry-notice-title"
              className="font-display text-3xl font-normal leading-snug tracking-tight text-black sm:text-4xl"
            >
              {notice.title || '入站必读公告'}
            </h2>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
              <span>{siteName}</span>
              {notice.updatedAt ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tnum">更新于 {formatDateTime(notice.updatedAt)}</span>
                </>
              ) : null}
            </div>
            <div className="mt-5 h-px w-full bg-black/10" />
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-7 py-5 sm:px-9 sm:py-6">
          <div className="space-y-4 text-[15px] leading-[1.85] text-black/80">
            {paragraphs.length > 0 ? (
              paragraphs.map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))
            ) : (
              <p className="whitespace-pre-line text-[#6F6F6F]">
                暂无公告正文内容。
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-black/10 bg-black/[0.015] px-7 py-5 sm:flex-row sm:items-center sm:px-9">
          <p className="text-center text-xs text-[#6F6F6F] sm:text-left">
            {isChristmas
              ? '圣诞老人说：读完这段话，礼物雨和雪球就自动上路了。'
              : '确认后可进入浏览，公告更新时将再次提示。'}
          </p>
          <button
            type="button"
            onClick={onAcknowledge}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-black px-8 py-2.5 text-sm font-medium text-white transition-transform hover:scale-[1.02] focus-visible:scale-[1.02] active:scale-[0.98]${
              isChristmas ? ' christmas-santa-cta' : ' editorial-cta'
            }`}
          >
            {isChristmas ? <Gift className="size-4" aria-hidden="true" /> : null}
            {isChristmas ? '收下这份祝福，进去看看' : '我已知晓'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const EntryNoticeModal = () => {
  const { settings, loading } = useSiteSettings();
  const { pathname } = useLocation();
  const [ackToken, setAckToken] = useState<string | null>(() => readAckToken());

  const notice = settings.entryNotice;
  const isBypassRoute =
    pathname.startsWith('/admin') || pathname.startsWith('/login');
  const hasContent = Boolean(notice.title.trim() || notice.content.trim());
  const currentToken = buildNoticeAckToken(notice);

  const shouldShow =
    !loading &&
    !isBypassRoute &&
    notice.enabled &&
    hasContent &&
    ackToken !== currentToken;

  if (!shouldShow) return null;

  const handleAcknowledge = (): void => {
    storeAckToken(currentToken);
    setAckToken(currentToken);
  };

  return (
    <EntryNoticeDialogView
      notice={notice}
      siteName={settings.siteName}
      onAcknowledge={handleAcknowledge}
    />
  );
};
