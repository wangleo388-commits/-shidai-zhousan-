import { useEffect, type RefObject } from 'react';

const FADE_SECONDS = 0.5;

export function useFadeLoopVideo(
  videoRef: RefObject<HTMLVideoElement | null>,
): void {
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = true;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    if (reduceMotion) {
      video.pause();
      try {
        video.currentTime = 0;
      } catch {
        // 首帧尚未就绪时忽略
      }
      video.style.opacity = '1';
      return;
    }

    let rafId = 0;
    let restartTimer: number | undefined;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const duration = video.duration;
      const current = video.currentTime;
      if (Number.isFinite(duration) && duration > 0) {
        let opacity = 1;
        if (current < FADE_SECONDS) {
          opacity = current / FADE_SECONDS;
        } else if (current > duration - FADE_SECONDS) {
          opacity = (duration - current) / FADE_SECONDS;
        }
        video.style.opacity = String(Math.min(1, Math.max(0, opacity)));
      } else {
        video.style.opacity = '1';
      }
      rafId = requestAnimationFrame(tick);
    };

    const handleEnded = () => {
      video.style.opacity = '0';
      restartTimer = window.setTimeout(() => {
        if (cancelled) return;
        video.currentTime = 0;
        void video.play().catch(() => undefined);
      }, 100);
    };

    video.addEventListener('ended', handleEnded);
    video.style.opacity = '0';
    void video.play().catch(() => undefined);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (restartTimer !== undefined) window.clearTimeout(restartTimer);
      video.removeEventListener('ended', handleEnded);
    };
  }, [videoRef]);
}
