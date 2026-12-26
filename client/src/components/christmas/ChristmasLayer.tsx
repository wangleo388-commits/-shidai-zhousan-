import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '@client/src/lib/theme';

/**
 * 圣诞主题特效层（高性能贴图版）：
 * - 所有 emoji 与雪球（含柔和阴影）在启动时一次性预绘制到离屏画布，
 *   每帧只做 drawImage 位图拷贝，避免每帧重绘彩色 emoji 与 shadowBlur。
 * - 分辨率按 1x 渲染并由 GPU 独立图层缩放，减少约 4 倍像素填充开销。
 * - 数量严格设上限，既保持「频繁醒目」又不会越积越多拖慢页面。
 */

const GIFT_EMOJIS = ['🎁', '🎀', '🍬', '🍭', '🔔', '🎄', '⭐', '🧦', '❄️'];
const SPRITE_PX = 160;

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
  sprite: number;
  alpha: number;
}

interface Snowball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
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
  if (pathname.startsWith('/articles/') && pathname !== '/articles') return 0.5;
  if (pathname.startsWith('/write') || pathname.startsWith('/admin')) return 0.4;
  if (pathname.startsWith('/login') || pathname.startsWith('/register')) return 0.65;
  return 0.7;
}

function createEmojiSprites(): HTMLCanvasElement[] {
  return GIFT_EMOJIS.map((emoji) => {
    const c = document.createElement('canvas');
    c.width = SPRITE_PX;
    c.height = SPRITE_PX;
    const g = c.getContext('2d');
    if (g) {
      g.font = `126px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(emoji, SPRITE_PX / 2, SPRITE_PX / 2 + 6);
    }
    return c;
  });
}

function createSnowballSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = SPRITE_PX;
  c.height = SPRITE_PX;
  const g = c.getContext('2d');
  if (!g) return c;
  const cx = SPRITE_PX / 2;
  const cy = SPRITE_PX / 2;
  const r = 58;

  // 柔和外阴影（仅预渲染这一次，运行期零 shadowBlur）
  g.save();
  g.shadowColor = 'rgba(70, 105, 140, 0.32)';
  g.shadowBlur = 14;
  g.shadowOffsetY = 4;
  const grad = g.createRadialGradient(cx - r * 0.35, cy - r * 0.38, r * 0.12, cx, cy, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.99)');
  grad.addColorStop(0.65, 'rgba(238, 246, 252, 0.97)');
  grad.addColorStop(1, 'rgba(200, 219, 237, 0.95)');
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fillStyle = grad;
  g.fill();
  g.restore();

  g.lineWidth = 2.4;
  g.strokeStyle = 'rgba(148, 176, 201, 0.65)';
  g.beginPath();
  g.arc(cx, cy, r - 1, 0, Math.PI * 2);
  g.stroke();

  g.beginPath();
  g.arc(cx - r * 0.3, cy - r * 0.35, r * 0.27, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255, 255, 255, 0.95)';
  g.fill();
  return c;
}

function makeGift(width: number, height: number, fromTop: boolean, fast = false): GiftParticle {
  const size = 18 + Math.random() * 18;
  return {
    x: Math.random() * width,
    y: fromTop ? -size : Math.random() * height,
    size,
    vy: (fast ? 200 : 60) + Math.random() * (fast ? 150 : 95),
    sway: 10 + Math.random() * 24,
    swaySpeed: 0.5 + Math.random() * 0.9,
    phase: Math.random() * Math.PI * 2,
    rot: (Math.random() - 0.5) * 0.9,
    vr: (Math.random() - 0.5) * 1.4,
    sprite: Math.floor(Math.random() * GIFT_EMOJIS.length),
    alpha: 0.88 + Math.random() * 0.12,
  };
}

function makeSnowball(width: number, height: number): Snowball {
  const fromLeft = Math.random() > 0.5;
  const r = 14 + Math.random() * 18;
  return {
    x: fromLeft ? -r : width + r,
    y: Math.random() * height * 0.42,
    vx: (fromLeft ? 1 : -1) * (130 + Math.random() * 190),
    vy: 30 + Math.random() * 90,
    r,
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
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const emojiSprites = createEmojiSprites();
    const ballSprite = createSnowballSprite();

    let gifts: GiftParticle[] = [];
    let balls: Snowball[] = [];
    let specks: Speck[] = [];
    let width = 0;
    let height = 0;
    let bankGradient: CanvasGradient | null = null;
    let rafId: number | null = null;
    let lastTime = 0;
    let giftTimer = 0;
    let ballTimer = 0;
    let burstTimer = 0;
    let resizeTimer: number | null = null;

    const maxGifts = (): number => (width < 720 ? 42 : 68);
    const maxBalls = (): number => (width < 720 ? 6 : 10);

    const stop = (): void => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const seed = (): void => {
      const base = Math.round(Math.min(maxGifts(), 24 + (width * height) / 34000) * density);
      gifts = Array.from({ length: Math.max(10, base) }, () => makeGift(width, height, false));
      balls = Array.from({ length: 3 }, () => makeSnowball(width, height));
      specks = [];
    };

    const resize = (): void => {
      width = window.innerWidth;
      height = window.innerHeight;
      // 1x 像素即可保证柔和美观，避免高分屏 4 倍像素开销
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      const bankHeight = Math.min(110, height * 0.14);
      bankGradient = ctx.createLinearGradient(0, height - bankHeight, 0, height);
      bankGradient.addColorStop(0, 'rgba(255, 255, 255, 0)');
      bankGradient.addColorStop(1, 'rgba(255, 255, 255, 0.42)');
      seed();
    };

    const drawGift = (gift: GiftParticle): void => {
      const sprite = emojiSprites[gift.sprite];
      if (!sprite) return;
      ctx.globalAlpha = gift.alpha;
      ctx.translate(gift.x, gift.y);
      ctx.rotate(gift.rot);
      ctx.drawImage(sprite, -gift.size * 0.5, -gift.size * 0.5, gift.size, gift.size);
      ctx.rotate(-gift.rot);
      ctx.translate(-gift.x, -gift.y);
      ctx.globalAlpha = 1;
    };

    const drawBall = (ball: Snowball): void => {
      // 贴图尺寸预留阴影空间，半径约为贴图一半缩放后的 58/80
      const drawSize = ball.r * (SPRITE_PX / 58);
      ctx.drawImage(ballSprite, ball.x - drawSize / 2, ball.y - drawSize / 2, drawSize, drawSize);
    };

    const drawSpeck = (speck: Speck): void => {
      ctx.globalAlpha = Math.max(0, Math.min(1, speck.life / 0.9));
      ctx.fillRect(speck.x, speck.y, speck.r * 2, speck.r * 2);
      ctx.globalAlpha = 1;
    };

    const drawAll = (): void => {
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < gifts.length; i += 1) drawGift(gifts[i]);
      for (let i = 0; i < balls.length; i += 1) drawBall(balls[i]);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      for (let i = 0; i < specks.length; i += 1) drawSpeck(specks[i]);
      if (bankGradient) {
        ctx.fillStyle = bankGradient;
        ctx.fillRect(0, height - Math.min(110, height * 0.14), width, Math.min(110, height * 0.14));
      }
    };

    const step = (time: number): void => {
      const delta = Math.min(Math.max((time - lastTime) / 1000, 0.001), 0.05);
      lastTime = time;
      const seconds = time / 1000;
      const giftInterval = 135 / density;
      const ballInterval = 680 / density;

      giftTimer += delta * 1000;
      while (giftTimer >= giftInterval) {
        giftTimer -= giftInterval;
        if (gifts.length < maxGifts()) gifts.push(makeGift(width, height, true));
      }

      ballTimer += delta * 1000;
      while (ballTimer >= ballInterval) {
        ballTimer -= ballInterval;
        if (balls.length < maxBalls()) balls.push(makeSnowball(width, height));
      }

      burstTimer += delta;
      if (burstTimer >= 5.6) {
        burstTimer = 0;
        for (let i = 0; i < 8 && gifts.length < maxGifts(); i += 1) {
          gifts.push(makeGift(width, height, true, true));
        }
        if (balls.length < maxBalls()) balls.push(makeSnowball(width, height));
      }

      for (let i = 0; i < gifts.length; i += 1) {
        const gift = gifts[i];
        gift.y += gift.vy * delta;
        gift.x += Math.sin(seconds * gift.swaySpeed + gift.phase) * gift.sway * delta;
        gift.rot += gift.vr * delta;
        if (gift.y > height + gift.size) {
          gift.y = -gift.size;
          gift.x = Math.random() * width;
          gift.sprite = Math.floor(Math.random() * GIFT_EMOJIS.length);
        }
      }

      for (let i = 0; i < balls.length; i += 1) {
        const ball = balls[i];
        ball.life -= delta;
        ball.vy += 640 * delta;
        ball.x += ball.vx * delta;
        ball.y += ball.vy * delta;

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
          if (specks.length < 90) {
            for (let k = 0; k < 4; k += 1) {
              specks.push({
                x: ball.x + (Math.random() - 0.5) * ball.r,
                y: height - 4,
                vx: (Math.random() - 0.5) * 90,
                vy: -40 - Math.random() * 90,
                r: 1 + Math.random() * 2,
                life: 0.85,
              });
            }
          }
          if (Math.abs(ball.vy) < 55) ball.life = Math.min(ball.life, 0.6);
        }
      }

      balls = balls.filter((ball) => ball.life > 0 && ball.x > -80 && ball.x < width + 80);

      for (let i = 0; i < specks.length; i += 1) {
        const s = specks[i];
        s.life -= delta;
        s.vy += 520 * delta;
        s.x += s.vx * delta;
        s.y += s.vy * delta;
      }
      specks = specks.filter((s) => s.life > 0);

      drawAll();
      rafId = requestAnimationFrame(step);
    };

    const start = (): void => {
      stop();
      resize();
      if (reduceQuery.matches) {
        drawAll();
        return;
      }
      lastTime = performance.now();
      giftTimer = 0;
      ballTimer = 0;
      burstTimer = 0;
      rafId = requestAnimationFrame(step);
    };

    const onResize = (): void => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        resizeTimer = null;
        start();
      }, 200);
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
      style={{ transform: 'translateZ(0)', willChange: 'transform' }}
      className="pointer-events-none fixed inset-0 z-30 h-full w-full select-none"
    />
  );
};
