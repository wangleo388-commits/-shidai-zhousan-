import { Link } from 'react-router-dom';
import { NY_ART, NY_ROLE_IMAGES, type NyArtKey } from './assets';

interface NewYearHeroProps {
  siteName: string;
  writeHref: string;
  userHref: string;
}

interface QuickNavItem {
  to: string;
  title: string;
  en: string;
  desc: string;
  icon: NyArtKey;
  corner: NyArtKey;
  kind: string;
}

const QUICK_NAV: QuickNavItem[] = [
  {
    to: '/subjournals',
    title: '子刊',
    en: 'Subjournals',
    desc: '走进同学们的新年小刊',
    icon: 'lanternCloud',
    corner: 'knotRed',
    kind: 'lantern',
  },
  {
    to: '/journal',
    title: '总刊',
    en: 'Annual Journal',
    desc: '翻阅时代周三总刊合辑',
    icon: 'fireworkPink',
    corner: 'fireworkDoodle',
    kind: 'firework',
  },
  {
    to: '__write__',
    title: '投稿',
    en: 'Write Now',
    desc: '新年第一篇，从这里落笔',
    icon: 'avatarBuns',
    corner: 'lanternRed',
    kind: 'avatar',
  },
  {
    to: '__user__',
    title: '用户主页',
    en: 'My Homepage',
    desc: '查看个人主页与作品',
    icon: 'avatarCheer',
    corner: 'lanternRed',
    kind: 'avatar',
  },
];

export const NewYearHero = ({
  siteName,
  writeHref,
  userHref,
}: NewYearHeroProps) => {
  return (
    <section
      aria-label="元旦封面"
      className="ny-cover relative z-40 flex min-h-[calc(100svh-84px)] items-center px-4 pb-14 pt-4 sm:px-6 sm:pb-20 lg:px-10"
    >
      <div aria-hidden="true" className="ny-cover-decor pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={NY_ART.lanternHang}
          alt=""
          className="ny-hang-lantern absolute -top-4 left-[3%] h-28 w-auto sm:h-44 lg:h-52"
        />
        <img
          src={NY_ART.lanternRed}
          alt=""
          className="ny-hang-lantern-2 absolute -top-5 right-[4%] hidden h-36 w-auto sm:block lg:h-44"
        />
        <img
          src={NY_ART.fireworkCluster}
          alt=""
          className="ny-firework-backdrop pointer-events-none absolute right-[12%] top-[2%] w-40 opacity-40 sm:right-[10%] sm:w-52 lg:right-[12%] lg:w-60"
        />
        <img
          src={NY_ART.knotRed}
          alt=""
          className="ny-knot-side absolute bottom-[10%] left-[1.5%] hidden w-10 opacity-55 xl:block"
        />
      </div>

      <div className="relative mx-auto grid w-full max-w-[1440px] items-center gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.08fr)] lg:gap-10">
        <div className="ny-cover-left relative order-2 flex items-end justify-center lg:order-1">
          <div aria-hidden="true" className="ny-cover-halo" />
          <img
            src={NY_ART.coverGirls}
            alt={`${siteName} 元旦插画`}
            draggable={false}
            className="ny-cover-art relative z-10 max-h-[36svh] w-auto max-w-full object-contain sm:max-h-[46svh] lg:max-h-[70svh]"
          />
          <div className="ny-cover-seal" aria-hidden="true">
            <span>新春</span>
            <span>纳福</span>
          </div>
        </div>

        <div className="ny-cover-right relative z-20 order-1 flex flex-col items-center text-center lg:order-2 lg:items-start lg:text-left">
          <p className="ny-cover-eyebrow animate-fade-rise inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium tracking-[0.2em] sm:text-xs">
            <img src={NY_ART.lanternRed} alt="" className="h-4 w-auto" aria-hidden="true" />
            2027 元旦特辑
            <img src={NY_ART.lanternRed} alt="" className="h-4 w-auto" aria-hidden="true" />
          </p>

          <h1 className="ny-hero-title mt-3 flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1 lg:justify-start">
            <span className="ny-hero-title-main">{siteName}</span>
            <span className="ny-hero-title-year">新年</span>
          </h1>

          <p className="ny-hero-subtitle mt-2 font-display text-lg tracking-wide text-[#7b1b22] sm:text-xl lg:text-2xl">
            灯映校园迎新岁 · 少年执笔写春秋
          </p>
          <p className="ny-hero-quote mt-2 max-w-xl text-xs leading-relaxed text-[#6b4740] sm:text-sm">
            Let every voice be heard, for free expression is the heart of freedom.
          </p>

          <div className="mt-5 w-full sm:mt-7">
            <div className="mb-3 flex items-center justify-center gap-2 text-xs font-medium tracking-[0.2em] text-[#7b1b22] lg:justify-start">
              <span aria-hidden="true" className="h-px w-7 bg-[#b8862f]/60" />
              新春快速导航
              <span aria-hidden="true" className="h-px w-7 bg-[#b8862f]/60" />
            </div>

            <div className="grid w-full grid-cols-2 gap-3 sm:gap-4">
              {QUICK_NAV.map((item) => (
                <Link
                  key={item.title}
                  to={
                    item.to === '__write__'
                      ? writeHref
                      : item.to === '__user__'
                        ? userHref
                        : item.to
                  }
                  className={`ny-quick-btn ny-quick-${item.kind} group relative flex items-center gap-3 overflow-hidden rounded-2xl px-3.5 py-3.5 text-left transition-all sm:px-5 sm:py-4`}
                >
                  <span aria-hidden="true" className="ny-quick-tassel" />
                  <img
                    src={NY_ART[item.icon]}
                    alt=""
                    aria-hidden="true"
                    className="ny-quick-icon size-12 shrink-0 object-contain sm:size-14"
                  />
                  <span className="relative z-10 min-w-0">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <span className="ny-quick-title font-display text-xl leading-tight sm:text-2xl">
                        {item.title}
                      </span>
                    </span>
                    <span className="mt-1 hidden text-xs leading-snug text-[#75443e] sm:block">
                      {item.desc}
                    </span>
                  </span>
                  <img
                    src={NY_ART[item.corner]}
                    alt=""
                    aria-hidden="true"
                    className="ny-quick-corner pointer-events-none absolute -right-1 -top-1 w-8 opacity-30 transition-opacity group-hover:opacity-70 sm:w-10"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

interface NewYearSectionMascotProps {
  index: number;
  side: 'left' | 'right';
  label: string;
}

export const NewYearSectionMascot = ({
  index,
  side,
  label,
}: NewYearSectionMascotProps) => {
  return (
    <div className={`ny-mascot-row is-${side}`} aria-hidden="true">
      <div className={`ny-mascot-card side-${side}`}>
        <img
          src={NY_ROLE_IMAGES[index % NY_ROLE_IMAGES.length]}
          alt=""
          draggable={false}
          className="ny-mascot-img"
        />
        <span className="ny-mascot-label">{label}</span>
      </div>
      <img
        src={side === 'right' ? NY_ART.lanternRed : NY_ART.lanternCloud}
        alt=""
        className="ny-mascot-lantern"
      />
    </div>
  );
};
