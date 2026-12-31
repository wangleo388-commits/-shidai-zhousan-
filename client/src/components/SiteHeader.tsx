import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, Bell } from 'lucide-react';
import { THEMES, hasAdminAccess } from '@shared/api.interface';
import { ContactPanel } from '@client/src/components/ContactPanel';
import {
  NotificationBell,
  NotificationUnreadBadge,
  NotificationUnreadDot,
} from '@client/src/components/NotificationBell';
import { ThemeToggle } from '@client/src/components/ThemeToggle';
import { ChristmasArt } from '@client/src/components/christmas/ChristmasArt';
import { NY_ART } from '@client/src/components/newyear/assets';
import { useAuth } from '@client/src/lib/auth';
import { useSiteSettings } from '@client/src/lib/site-settings';
import { useTheme } from '@client/src/lib/theme';
import { cn } from '@/lib/utils';

interface SiteHeaderProps {
  variant?: 'home' | 'page';
}

export const SiteHeader = ({ variant = 'page' }: SiteHeaderProps) => {
  const { user, loading } = useAuth();
  const { settings } = useSiteSettings();
  const { theme, chooseTheme } = useTheme();
  const location = useLocation();
  const [contactOpen, setContactOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    let rafId = 0;
    const updateScrolled = (): void => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setScrolled(window.scrollY > 16);
      });
    };
    updateScrolled();
    window.addEventListener('scroll', updateScrolled, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateScrolled);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const writeHref = user ? '/write' : '/login?redirect=%2Fwrite';
  const isHomeCover = variant === 'home';
  const isChristmas = theme === 'christmas';
  const isNewYear = theme === 'newyear';

  const navLinkClass = (active: boolean) =>
    cn(
      'nav-underline inline-block whitespace-nowrap text-sm',
      active ? 'is-active text-black' : 'text-[#6F6F6F] hover:text-black',
      isChristmas && 'christmas-nav-pill',
      isNewYear && 'ny-nav-pill',
    );

  return (
    <>
      <header
        className={cn(
          'site-header sticky top-0 z-[45] w-full',
          variant === 'page' && 'site-header-page border-b border-black/10',
          scrolled && 'is-scrolled',
        )}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-5 sm:gap-3 sm:px-6 lg:px-8 2xl:max-w-[1560px]">
          <Link
            to="/"
            className="flex min-w-0 shrink items-center gap-2 sm:gap-2.5"
            aria-label={`${settings.siteName} 首页`}
          >
            <ChristmasArt art="tree" size={42} delay={0} className="christmas-art-logo" />
            {isNewYear ? (
              <img
                src={NY_ART.lanternRed}
                alt=""
                aria-hidden="true"
                className="ny-header-logo-art h-9 w-auto shrink-0 object-contain sm:h-11"
              />
            ) : null}
            <span className="flex min-w-0 items-baseline gap-1.5 sm:gap-2">
              <span className="font-display truncate whitespace-nowrap text-xl leading-none tracking-tight text-black sm:text-2xl lg:text-2xl xl:text-3xl">
                {settings.siteName}
              </span>
              <span className="whitespace-nowrap text-[9px] font-medium uppercase tracking-[0.14em] text-[#6F6F6F] sm:text-[10px] sm:tracking-[0.2em]">
                {isHomeCover ? (
                  <>
                    <span className="hidden sm:inline">STUDENT JOURNAL</span>
                    <span className="hidden min-[430px]:inline sm:hidden">JOURNAL</span>
                  </>
                ) : (
                  'WEEKLY'
                )}
              </span>
            </span>
          </Link>

          <nav
            className="hidden shrink-0 items-center gap-2 xl:gap-3 min-[1080px]:flex"
            aria-label="主导航"
          >
            <NavLink to="/" end className={({ isActive }) => navLinkClass(isActive)}>
              <ChristmasArt art="tree" size={30} delay={0} className="christmas-art-nav" />
              {isNewYear ? (
                <img src={NY_ART.lanternRed} alt="" aria-hidden="true" className="ny-nav-art" />
              ) : null}
              <span>首页</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">Home</span>
            </NavLink>
            <NavLink
              to="/subjournals"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <ChristmasArt art="wreath" size={30} delay={140} className="christmas-art-nav" />
              {isNewYear ? (
                <img src={NY_ART.lanternCloud} alt="" aria-hidden="true" className="ny-nav-art" />
              ) : null}
              <span>子刊</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">Journals</span>
            </NavLink>
            <NavLink
              to="/journal"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <ChristmasArt art="gift" size={30} delay={480} className="christmas-art-nav" />
              {isNewYear ? (
                <img src={NY_ART.fireworkPink} alt="" aria-hidden="true" className="ny-nav-art" />
              ) : null}
              <span>总刊</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">Journal</span>
            </NavLink>
            <NavLink
              to="/leaderboard"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <ChristmasArt art="star" size={28} delay={280} className="christmas-art-nav" />
              {isNewYear ? (
                <img src={NY_ART.avatarPlum} alt="" aria-hidden="true" className="ny-nav-art" />
              ) : null}
              <span>榜单</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">Rankings</span>
            </NavLink>
            <NavLink
              to="/polls"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <ChristmasArt art="reindeer" size={32} delay={420} className="christmas-art-nav" />
              {isNewYear ? (
                <img src={NY_ART.knotRed} alt="" aria-hidden="true" className="ny-nav-art" />
              ) : null}
              <span>投票</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">Polls</span>
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              <ChristmasArt art="snowman" size={31} delay={560} className="christmas-art-nav" />
              {isNewYear ? (
                <img src={NY_ART.fireworkDoodle} alt="" aria-hidden="true" className="ny-nav-art" />
              ) : null}
              <span>关于</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">About</span>
            </NavLink>
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className={cn(
                'nav-underline whitespace-nowrap text-sm text-[#6F6F6F] hover:text-black',
                isChristmas && 'christmas-nav-pill',
                isNewYear && 'ny-nav-pill',
              )}
            >
              <ChristmasArt art="stocking" size={30} delay={700} className="christmas-art-nav" />
              {isNewYear ? (
                <img src={NY_ART.lanternHang} alt="" aria-hidden="true" className="ny-nav-art" />
              ) : null}
              <span>联系</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">Contact</span>
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {!loading && user ? (
              <div className="hidden items-center gap-3 2xl:flex">
                {hasAdminAccess(user) ? (
                  <Link
                    to="/admin"
                    className={cn(
                      'nav-underline inline-flex items-center text-sm text-[#6F6F6F] hover:text-black',
                      isChristmas && 'christmas-nav-pill',
                      isNewYear && 'ny-nav-pill',
                    )}
                  >
                    <ChristmasArt art="bell" size={28} delay={840} className="christmas-art-nav" />
                    {isNewYear ? (
                      <img src={NY_ART.fireworkPink} alt="" aria-hidden="true" className="ny-nav-art" />
                    ) : null}
                    <span>后台</span>
                  </Link>
                ) : null}
                <Link
                  to="/account"
                  className={cn(
                    'nav-underline inline-flex max-w-36 items-center truncate text-sm text-[#6F6F6F] hover:text-black',
                    isChristmas && 'christmas-nav-pill',
                    isNewYear && 'ny-nav-pill',
                  )}
                >
                  <ChristmasArt art="deer-gold" size={28} delay={980} className="christmas-art-nav" />
                  {isNewYear ? (
                    <img src={NY_ART.avatarBuns} alt="" aria-hidden="true" className="ny-nav-art" />
                  ) : null}
                  <span className="truncate">{user.nickname}</span>
                </Link>
              </div>
            ) : null}

            <NotificationBell className="hidden sm:inline-flex" />
            <ThemeToggle className="hidden sm:inline-flex" />
            <ThemeToggle compact className="sm:hidden" />

            <Link
              to={writeHref}
              aria-label="开始投稿"
              className={cn(
                'header-write-cta inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-black px-3 py-1.5 text-sm text-white transition-transform hover:scale-[1.03] focus-visible:scale-[1.03] sm:px-5 sm:py-2',
                isChristmas && 'christmas-cta-pill',
                isNewYear && 'ny-cta-pill',
              )}
            >
              <ChristmasArt art="santa-sack" size={32} delay={200} className="christmas-art-cta" />
              {isNewYear ? (
                <img src={NY_ART.avatarYingchun} alt="" aria-hidden="true" className="ny-cta-art" />
              ) : null}
              <span className="header-write-label">开始投稿</span>
              <span className="en-label ml-1.5 hidden 2xl:inline">
                Start writing
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full text-black transition-colors hover:bg-black/5 min-[1080px]:hidden"
            >
              <NotificationUnreadDot />
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav
            id="mobile-menu"
            aria-label="移动端导航"
            className="mobile-nav-panel absolute inset-x-0 top-full z-20 max-h-[calc(100dvh-5rem)] overflow-y-auto border-y px-6 py-4 min-[1080px]:hidden"
          >
            <div className="flex flex-col gap-1.5 text-sm">
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-black hover:bg-black/5"
              >
                <ChristmasArt art="tree" size={28} delay={0} />
                首页
                <span className="en-label ml-2">Home</span>
              </Link>
              <Link
                to="/subjournals"
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                <ChristmasArt art="wreath" size={28} delay={80} />
                子刊
                <span className="en-label ml-2">Journals</span>
              </Link>
              <Link
                to="/journal"
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                <ChristmasArt art="gift" size={28} delay={120} />
                时代周三总刊
                <span className="en-label ml-2">Journal</span>
              </Link>
              <Link
                to="/leaderboard"
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                <ChristmasArt art="star" size={26} delay={160} />
                榜单
                <span className="en-label ml-2">Rankings</span>
              </Link>
              <Link
                to="/polls"
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                <ChristmasArt art="reindeer" size={30} delay={240} />
                投票
                <span className="en-label ml-2">Polls</span>
              </Link>
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                <ChristmasArt art="snowman" size={28} delay={320} />
                关于
                <span className="en-label ml-2">About</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setContactOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                <ChristmasArt art="stocking" size={28} delay={400} />
                联系
                <span className="en-label ml-2">Contact</span>
              </button>
              <Link
                to="/activities"
                className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                <ChristmasArt art="bell" size={28} delay={480} />
                活动
                <span className="en-label ml-2">Activities</span>
              </Link>
              <div className="px-2 py-2">
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#6F6F6F]">
                  选择主题 · Theme
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {THEMES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        chooseTheme(item);
                        setMenuOpen(false);
                      }}
                      className={
                        item === theme
                          ? 'rounded-xl border border-current px-2 py-1.5 text-xs font-semibold'
                          : 'rounded-xl bg-black/[0.04] px-2 py-1.5 text-xs text-[#6F6F6F] hover:bg-black/10'
                      }
                    >
                      {item === 'default'
                        ? '默认'
                        : item === 'winter'
                          ? '冬季'
                          : item === 'christmas'
                            ? '圣诞奇遇'
                            : '元旦新春'}
                    </button>
                  ))}
                </div>
              </div>
              {user ? (
                <>
                  <Link
                    to="/notifications"
                    className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 font-medium text-[#8f1722] hover:bg-black/5"
                  >
                    <Bell className="size-5 shrink-0" />
                    消息通知
                    <span className="en-label ml-2">Messages</span>
                    <NotificationUnreadBadge className="ml-auto" />
                  </Link>
                  <Link
                    to="/mine"
                    className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                  >
                    <ChristmasArt art="candy-cane" size={28} delay={640} />
                    我的文章
                  </Link>
                  <Link
                    to="/pen-names"
                    className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                  >
                    <ChristmasArt art="cocoa" size={28} delay={720} />
                    我的笔名
                  </Link>
                  <Link
                    to="/account"
                    className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                  >
                    <ChristmasArt art="gift" size={28} delay={800} />
                    账号设置（{user.nickname}）
                  </Link>
                  {hasAdminAccess(user) ? (
                    <Link
                      to="/admin"
                      className="inline-flex items-center gap-2 rounded-md px-2 py-1.5 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                    >
                      <ChristmasArt art="bell" size={28} delay={880} />
                      {user.role === 'admin' ? '管理员后台' : '审核后台'}
                    </Link>
                  ) : null}
                </>
              ) : null}
            </div>
          </nav>
        ) : null}
      </header>

      <ContactPanel open={contactOpen} onOpenChange={setContactOpen} />
    </>
  );
};
