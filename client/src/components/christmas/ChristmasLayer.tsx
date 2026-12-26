import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '@client/src/lib/theme';

/**
 * 圣诞主题特效层：
 * - 礼物雨：礼物盒 / 糖果 / 铃铛 / 星星持续从页面顶部密集落下，并周期性爆发一波
 * - 雪球：白色雪球斜向抛出、落地弹跳、左右碰壁回弹，滚动时抛出雪屑
 * 全部绘制在同一张 canvas 上，pointer-events-none，不影响任何交互。
 */

const GIFT_EMOJIS = ['🎁', '🎀', '🍬', '🍭', '🔔', '🎄', '⭐', '🧦', '❄️'];

interface GiftParticle {
  x: number;
  y: number;
  size: number;
  vy: number;
  sway: number;
  swaySpeed: number;
  phase: number;
  rot: number;
  vr: number;
  emoji: string;
  alpha: number;
}

interface Snowball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  spin: number;
  life: number;
}

interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
}

function getDensity(pathname: string): number {
  if (pathname === '/') return 1;
  if (pathname.startsWith('/articles/') && pathname !== '/articles') return 0.55;
  if (pathname.startsWith('/write') || pathname.startsWith('/admin')) return 0.5;
  if (pathname.startsWith('/login') || pathname.startsWith('/register')) return 0.7;
  return 0.75;
}

function makeGift(width: number, height: number, fromTop: boolean, fast = false): GiftParticle {
  const size = 16 + Math.random() * 18;
  return {
    x: Math.random() * width,
    y: fromTop ? -size : Math.random() * height,
    size,
    vy: (fast ? 190 : 55) + Math.random() * (fast ? 160 : 95),
    sway: 10 + Math.random() * 26,
    swaySpeed: 0.5 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    rot: (Math.random() - 0.5) * 0.9,
    vr: (Math.random() - 0.5) * 1.5,
    emoji: GIFT_EMOJIS[Math.floor(Math.random() * GIFT_EMOJIS.length)] ?? '🎁',
    alpha: 0.86 + Math.random() * 0.14,
  };
}

function makeSnowball(width: number, height: number): Snowball {
  const fromLeft = Math.random() > 0.5;
  const r = 12 + Math.random() * 18;
  return {
    x: fromLeft ? -r : width + r,
    y: Math.random() * height * 0.45,
    vx: (fromLeft ? 1 : -1) * (110 + Math.random() * 190),
    vy: 30 + Math.random() * 90,
    r,
    spin: Math.random() * Math.PI * 2,
    life: 5.5 + Math.random() * 2.5,
  };
}

export const ChristmasLayer = () => {
  const { theme } = useTheme();
  const { pathname } = useLocation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const density = getDensity(pathname);

  useEffect(() => {
    if (theme !== 'christmas') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    let gifts: GiftParticle[] = [];
    let balls: Snowball[] = [];
    let specks: Speck[] = [];
    let width = 0;
    let height = 0;
    let rafId: number | null = null;
    let lastTime = 0;
    let giftTimer = 0;
    let ballTimer = 0;
    let burstTimer = 0;
    let resizeTimer: number | null = null;

    const maxGifts = (): number => (width < 720 ? 52 : 92);

    const stop = (): void => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const seed = (): void => {
      const base = Math.round(Math.min(maxGifts(), 26 + (width * height) / 26000) * density);
      gifts = Array.from({ length: Math.max(10, base) }, () => makeGift(width, height, false));
      balls = Array.from({ length: 3 }, () => makeSnowball(width, height));
      specks = [];
    };

    const resize = (): void => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const drawSnowBank = (): void => {
      const bankHeight = Math.min(120, height * 0.16);
      const gradient = ctx.createLinearGradient(0, height - bankHeight, 0, height);
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
      gradient.addColorStop(1, 'rgba(255, 255, 255, 0.5)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, height - bankHeight, width, bankHeight);
    };

    const drawBall = (ball: Snowball): void => {
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.shadowColor = 'rgba(86, 116, 145, 0.35)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 3;
      const gradient = ctx.createRadialGradient(
        -ball.r * 0.35,
        -ball.r * 0.4,
        ball.r * 0.15,
        0,
        0,
        ball.r,
      );
      gradient.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      gradient.addColorStop(0.65, 'rgba(238, 246, 252, 0.96)');
      gradient.addColorStop(1, 'rgba(202, 221, 238, 0.94)');
      ctx.beginPath();
      ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(148, 176, 201, 0.7)';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-ball.r * 0.3, -ball.r * 0.35, ball.r * 0.28, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.fill();
      ctx.restore();
    };

    const drawGift = (gift: GiftParticle): void => {
      ctx.save();
      ctx.globalAlpha = gift.alpha;
      ctx.translate(gift.x, gift.y);
      ctx.rotate(gift.rot);
      ctx.font = `${gift.size.toFixed(1)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gift.emoji, 0, 0);
      ctx.restore();
    };

    const drawSpeck = (speck: Speck): void => {
      ctx.beginPath();
      ctx.arc(speck.x, speck.y, speck.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.max(0, speck.life / 0.9).toFixed(3)})`;
      ctx.fill();
    };

    const collectFallback = (): void => {
      ctx.clearRect(0, 0, width, height);
      gifts.slice(0, 24).forEach(drawGift);
      balls.forEach(drawBall);
      drawSnowBank();
    };

    const step = (time: number): void => {
      const delta = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;
      const seconds = time / 1000;
      const giftInterval = 105 / density;
      const ballInterval = 520 / density;

      giftTimer += delta * 1000;
      while (giftTimer >= giftInterval) {
        giftTimer -= giftInterval;
        if (gifts.length < maxGifts()) gifts.push(makeGift(width, height, true));
      }

      ballTimer += delta * 1000;
      while (ballTimer >= ballInterval) {
        ballTimer -= ballInterval;
        if (balls.length < 18) balls.push(makeSnowball(width, height));
      }

      burstTimer += delta;
      if (burstTimer >= 5.2) {
        burstTimer = 0;
        for (let i = 0; i < 12; i += 1) {
          const burstGift = makeGift(width, height, true, true);
          burstGift.x = Math.random() * width;
          gifts.push(burstGift);
        }
        if (gifts.length > maxGifts() + 24) {
          gifts = gifts.slice(gifts.length - (maxGifts() + 24));
        }
        balls.push(makeSnowball(width, height));
      }

      ctx.clearRect(0, 0, width, height);

      for (const gift of gifts) {
        gift.y += gift.vy * delta;
        gift.x += Math.sin(seconds * gift.swaySpeed + gift.phase) * gift.sway * delta;
        gift.rot += gift.vr * delta;
        if (gift.y > height + gift.size) {
          gift.y = -gift.size;
          gift.x = Math.random() * width;
          gift.emoji = GIFT_EMOJIS[Math.floor(Math.random() * GIFT_EMOJIS.length)] ?? '🎁';
        }
        drawGift(gift);
      }

      for (const ball of balls) {
        ball.life -= delta;
        ball.vy += 640 * delta;
        ball.x += ball.vx * delta;
        ball.y += ball.vy * delta;
        ball.spin += (ball.vx / Math.max(ball.r, 1)) * delta;

        if (ball.x - ball.r < 0 && ball.vx < 0) {
          ball.x = ball.r;
          ball.vx *= -0.72;
        } else if (ball.x + ball.r > width && ball.vx > 0) {
          ball.x = width - ball.r;
          ball.vx *= -0.72;
        }

        if (ball.y + ball.r > height) {
          ball.y = height - ball.r;
          ball.vy *= -0.62;
          ball.vx *= 0.86;
          for (let i = 0; i < 5; i += 1) {
            specks.push({
              x: ball.x + (Math.random() - 0.5) * ball.r,
              y: height - 2,
              vx: (Math.random() - 0.5) * 90,
              vy: -40 - Math.random() * 90,
              r: 1 + Math.random() * 2.2,
              life: 0.9,
            });
          }
          if (Math.abs(ball.vy) < 55) ball.life = Math.min(ball.life, 0.6);
        }
        drawBall(ball);
      }

      balls = balls.filter(
        (ball) => ball.life > 0 && ball.x > -80 && ball.x < width + 80,
      );

      for (const speck of specks) {
        speck.life -= delta;
        speck.vy += 520 * delta;
        speck.x += speck.vx * delta;
        speck.y += speck.vy * delta;
        drawSpeck(speck);
      }
      specks = specks.filter((speck) => speck.life > 0);

      drawSnowBank();
      rafId = requestAnimationFrame(step);
    };

    const start = (): void => {
      stop();
      resize();
      if (reduceQuery.matches) {
        collectFallback();
        return;
      }
      lastTime = performance.now();
      giftTimer = 0;
      ballTimer = 0;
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
        stop();
        return;
      }
      if (reduceQuery.matches) return;
      if (rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    const onReduceChange = (): void => start();

    start();
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    reduceQuery.addEventListener('change', onReduceChange);

    return () => {
      stop();
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceQuery.removeEventListener('change', onReduceChange);
      ctx.clearRect(0, 0, width, height);
    };
  }, [theme, density]);

  if (theme !== 'christmas') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 h-full w-full select-none"
    />
  );
};

