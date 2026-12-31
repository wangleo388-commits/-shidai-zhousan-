import { useLocation } from 'react-router-dom';
import { usePrefersReducedMotion } from '@client/src/hooks/use-prefers-reduced-motion';
import { useTheme } from '@client/src/lib/theme';
import { NY_ART, type NyArtKey } from './assets';

interface FloatingItem {
  key: NyArtKey;
  left: string;
  size: number;
  duration: number;
  delay: number;
}

const FLOATING_ITEMS: FloatingItem[] = [
  { key: 'lanternRed', left: '4%', size: 26, duration: 21, delay: 0 },
  { key: 'knotRed', left: '14%', size: 22, duration: 25, delay: 6 },
  { key: 'fireworkPink', left: '26%', size: 30, duration: 28, delay: 12 },
  { key: 'lanternCloud', left: '72%', size: 24, duration: 24, delay: 3 },
  { key: 'fireworkDoodle', left: '86%', size: 28, duration: 27, delay: 9 },
  { key: 'knotRed', left: '95%', size: 20, duration: 23, delay: 15 },
];

export const NewYearLayer = () => {
  const { theme } = useTheme();
  const { pathname } = useLocation();
  const reducedMotion = usePrefersReducedMotion();

  if (theme !== 'newyear' || reducedMotion || pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[35] overflow-hidden"
    >
      {FLOATING_ITEMS.map((item) => (
        <img
          key={`${item.left}-${item.key}`}
          src={NY_ART[item.key]}
          alt=""
          draggable={false}
          className="ny-float-lantern absolute top-[-80px] w-auto opacity-45"
          style={{
            left: item.left,
            height: `${item.size}px`,
            animationDuration: `${item.duration}s`,
            animationDelay: `${item.delay}s`,
          }}
        />
      ))}
    </div>
  );
};
