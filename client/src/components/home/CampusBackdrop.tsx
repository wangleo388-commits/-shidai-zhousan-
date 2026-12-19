import { useEffect, useMemo, useState } from 'react';
import campusArcade from '@client/src/assets/campus/campus-3.webp';
import campusMorning from '@client/src/assets/campus/campus-1.webp';
import campusTrack from '@client/src/assets/campus/campus-2.webp';
import type { PublicBackgroundImageItem } from '@shared/api.interface';
import { usePrefersReducedMotion } from '@client/src/hooks/use-prefers-reduced-motion';
import { Image } from '@client/src/components/ui/image';
import { cn } from '@/lib/utils';

interface CampusSlide {
  id: string;
  url: string;
}

const DEFAULT_SLIDES: CampusSlide[] = [
  { id: 'default-campus-1', url: campusMorning },
  { id: 'default-campus-2', url: campusTrack },
  { id: 'default-campus-3', url: campusArcade },
];

export const CAMPUS_IMAGES = DEFAULT_SLIDES.map((slide) => slide.url);

const SLIDE_INTERVAL_MS = 8000;

interface CampusHeroBackdropProps {
  images?: PublicBackgroundImageItem[];
}

export const CampusHeroBackdrop = ({ images = [] }: CampusHeroBackdropProps) => {
  const reducedMotion = usePrefersReducedMotion();
  const [active, setActive] = useState<number>(0);
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [failedMap, setFailedMap] = useState<Record<string, boolean>>({});

  const slides = useMemo<CampusSlide[]>(() => {
    if (images.length === 0) return DEFAULT_SLIDES;
    return images.map((item) => ({ id: item.id, url: item.url }));
  }, [images]);
  const slideKey = slides.map((slide) => slide.id).join('|');

  useEffect(() => {
    setActive(0);
  }, [slideKey]);

  useEffect(() => {
    if (reducedMotion) {
      setActive(0);
      return;
    }
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % slides.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reducedMotion, slides.length, slideKey]);

  return (
    <div
      className="campus-hero pointer-events-none absolute inset-x-0 top-0 z-0 h-screen h-[100svh] overflow-hidden"
      aria-hidden="true"
    >
      <div className="campus-fallback absolute inset-0" />
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          className={cn(
            'campus-slide absolute inset-0',
            active === index && 'is-active',
          )}
        >
          <div
            className={cn(
              'campus-kenburns absolute inset-0',
              `campus-kenburns-${(index % 3) + 1}`,
            )}
          >
            {failedMap[slide.id] ? (
              <div
                className={cn(
                  'campus-slide-fallback absolute inset-0',
                  `campus-slide-fallback-${(index % 3) + 1}`,
                )}
              />
            ) : (
              <Image
                src={slide.url}
                alt=""
                sizes="100vw"
                loading={index === 0 ? 'eager' : 'lazy'}
                decoding="async"
                draggable={false}
                onLoad={() =>
                  setLoadedMap((previous) => ({
                    ...previous,
                    [slide.id]: true,
                  }))
                }
                onError={() =>
                  setFailedMap((previous) => ({
                    ...previous,
                    [slide.id]: true,
                  }))
                }
                className={cn(
                  'campus-image h-full w-full object-cover',
                  loadedMap[slide.id] && 'is-loaded',
                )}
              />
            )}
          </div>
        </div>
      ))}
      <div className="campus-hero-overlay absolute inset-0" />
      <div className="campus-hero-vignette absolute inset-0" />
    </div>
  );
};

interface CampusAmbientProps {
  imageIndex?: number;
  className?: string;
}

export const CampusAmbient = ({
  imageIndex = 0,
  className,
}: CampusAmbientProps) => {
  const [failed, setFailed] = useState<boolean>(false);
  const src = CAMPUS_IMAGES[imageIndex % CAMPUS_IMAGES.length];

  return (
    <div
      className={cn(
        'campus-ambient pointer-events-none absolute inset-x-0 top-0 h-[320px] overflow-hidden sm:h-[380px]',
        className,
      )}
      aria-hidden="true"
    >
      <div className="campus-ambient-fallback absolute inset-0" />
      {failed ? null : (
        <Image
          src={src}
          alt=""
          sizes="100vw"
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className="campus-ambient-image h-full w-full object-cover"
        />
      )}
      <div className="campus-ambient-overlay absolute inset-0" />
    </div>
  );
};
