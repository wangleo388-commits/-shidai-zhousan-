import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@client/src/hooks/use-prefers-reduced-motion';
import { cn } from '@/lib/utils';

interface CountUpProps {
  value: number;
  duration?: number;
  className?: string;
  suffix?: string;
}

const formatValue = (value: number): string =>
  Number.isInteger(value)
    ? String(Math.round(value))
    : String(Number(value.toFixed(2)));

export const CountUp = ({
  value,
  duration = 900,
  className,
  suffix,
}: CountUpProps) => {
  const reducedMotion = usePrefersReducedMotion();
  const ref = useRef<HTMLSpanElement | null>(null);
  const startedRef = useRef<boolean>(false);
  const [display, setDisplay] = useState<number>(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      setDisplay(value);
      return;
    }
    startedRef.current = false;
    setDisplay(0);
    let rafId = 0;
    const run = (): void => {
      if (startedRef.current) return;
      startedRef.current = true;
      const start = performance.now();
      const tick = (now: number): void => {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplay(value * eased);
        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          setDisplay(value);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          run();
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [value, duration, reducedMotion]);

  return (
    <span ref={ref} className={cn('tnum', className)}>
      {formatValue(display)}
      {suffix}
    </span>
  );
};
