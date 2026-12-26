import { useTheme } from '@client/src/lib/theme';
import { cn } from '@/lib/utils';

import santaUrl from '@client/src/assets/christmas/santa.webp';
import santaSackUrl from '@client/src/assets/christmas/santa-sack.webp';
import treeUrl from '@client/src/assets/christmas/tree.webp';
import reindeerUrl from '@client/src/assets/christmas/reindeer.webp';
import snowmanUrl from '@client/src/assets/christmas/snowman.webp';
import giftUrl from '@client/src/assets/christmas/gift.webp';
import wreathUrl from '@client/src/assets/christmas/wreath.webp';
import snowflakeUrl from '@client/src/assets/christmas/snowflake.webp';
import stockingUrl from '@client/src/assets/christmas/stocking.webp';
import candyCaneUrl from '@client/src/assets/christmas/candy-cane.webp';
import bellUrl from '@client/src/assets/christmas/bell.webp';
import cocoaUrl from '@client/src/assets/christmas/cocoa.webp';
import starUrl from '@client/src/assets/christmas/star.webp';
import deerGoldUrl from '@client/src/assets/christmas/deer-gold.webp';

export type ChristmasArtName =
  | 'santa'
  | 'santa-sack'
  | 'tree'
  | 'reindeer'
  | 'snowman'
  | 'gift'
  | 'wreath'
  | 'snowflake'
  | 'stocking'
  | 'candy-cane'
  | 'bell'
  | 'cocoa'
  | 'star'
  | 'deer-gold';

const ART_MAP: Record<ChristmasArtName, string> = {
  santa: santaUrl,
  'santa-sack': santaSackUrl,
  tree: treeUrl,
  reindeer: reindeerUrl,
  snowman: snowmanUrl,
  gift: giftUrl,
  wreath: wreathUrl,
  snowflake: snowflakeUrl,
  stocking: stockingUrl,
  'candy-cane': candyCaneUrl,
  bell: bellUrl,
  cocoa: cocoaUrl,
  star: starUrl,
  'deer-gold': deerGoldUrl,
};

interface ChristmasArtProps {
  art: ChristmasArtName;
  /** 显示高度（像素），宽度按比例自适应 */
  size?: number;
  delay?: number;
  className?: string;
}

/**
 * 圣诞主题插画装饰：使用水彩插画原图（抠透明底），
 * 只在 christmas 主题下渲染；其他主题下返回 null，不占用布局空间。
 */
export const ChristmasArt = ({
  art,
  size = 34,
  delay = 0,
  className,
}: ChristmasArtProps) => {
  const { theme } = useTheme();
  if (theme !== 'christmas') return null;

  return (
    <img
      src={ART_MAP[art]}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={cn('christmas-art', className)}
      style={{ height: `${size}px`, animationDelay: `${delay}ms` }}
    />
  );
};
