import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '@client/src/lib/theme';

interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speed: number;
  sway: number;
  swaySpeed: number;
  phase: number;
  fill: string;
}

const FLAKE_COLOR = '112, 141, 171';

function getSnowDensity(pathname: string): number {
  if (pathname === '/') return 1;
  if (pathname.startsWith('/articles/') && pathname !== '/articles') {
    return 0.4;
  }
  if (pathname.startsWith('/write') || pathname.startsWith('/admin')) {
    return 0.45;
  }
  if (
    pathname.startsWith('/account') ||
    pathname.startsWith('/pen-names') ||
    pathname.startsWith('/mine') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register')
  ) {
    return 0.65;
  }
  return 0.75;
}

function createFlake(width: number, height: number): Snowflake {
  const radius = 0.6 + Math.random() * 1.15;
  const alpha = 0.22 + Math.random() * 0.34;
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    radius,
    speed: 14 + Math.random() * 24,
    sway: 5 + Math.random() * 9,
    swaySpeed: 0.4 + Math.random() * 0.5,
    phase: Math.random() * Math.PI * 2,
    fill: `rgba(${FLAKE_COLOR}, ${alpha.toFixed(3)})`,
  };
}

export const SnowLayer = () => {
  const { theme } = useTheme();
  const { pathname } = useLocation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const density = getSnowDensity(pathname);

  useEffect(() => {
    if (theme !== 'winter') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let flakes: Snowflake[] = [];
    let width = 0;
    let height = 0;
    let rafId: number | null = null;
    let lastTime = 0;
    let resizeTimer: number | null = null;

    const stopAnimation = (): void => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const seedFlakes = (): void => {
      const base = Math.min(
        84,
        Math.max(18, Math.round((width * height) / 20000)),
      );
      const count = Math.max(10, Math.round(base * density));
      flakes = Array.from({ length: count }, () => createFlake(width, height));
    };

    const resizeCanvas = (): void => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seedFlakes();
    };

    const drawFrame = (): void => {
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        ctx.beginPath();
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fillStyle = flake.fill;
        ctx.fill();
      }
    };

    const step = (time: number): void => {
      const delta = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      const seconds = time / 1000;
      for (const flake of flakes) {
        flake.y += flake.speed * delta;
        flake.x +=
          Math.sin(seconds * flake.swaySpeed + flake.phase) *
          flake.sway *
          delta;
        if (flake.y > height + 4) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }
        if (flake.x < -4) {
          flake.x = width + 4;
        } else if (flake.x > width + 4) {
          flake.x = -4;
        }
      }
      drawFrame();
      rafId = requestAnimationFrame(step);
    };

    const start = (): void => {
      stopAnimation();
      resizeCanvas();
      if (reduceQuery.matches) {
        drawFrame();
        return;
      }
      lastTime = performance.now();
      rafId = requestAnimationFrame(step);
    };

    const onResize = (): void => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        start();
      }, 160);
    };

    const onVisibilityChange = (): void => {
      if (document.hidden) {
        stopAnimation();
        return;
      }
      if (reduceQuery.matches) return;
      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const onReduceChange = (): void => {
      start();
    };

    start();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    reduceQuery.addEventListener('change', onReduceChange);

    return () => {
      stopAnimation();
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceQuery.removeEventListener('change', onReduceChange);
      ctx.clearRect(0, 0, width, height);
    };
  }, [theme, density]);

  if (theme !== 'winter') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full select-none"
    />
  );
};
