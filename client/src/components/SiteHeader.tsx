import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { THEME_LABELS, hasAdminAccess } from '@shared/api.interface';
import { ContactPanel } from '@client/src/components/ContactPanel';
import { ThemeToggle } from '@client/src/components/ThemeToggle';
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
  const { theme, toggleTheme } = useTheme();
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

  const navLinkClass = (active: boolean) =>
    cn(
      'nav-underline inline-block whitespace-nowrap text-sm',
      active
        ? 'is-active text-black'
        : 'text-[#6F6F6F] hover:text-black',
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
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-6 sm:gap-4 sm:px-8">
          <Link
            to="/"
            className="flex shrink-0 items-baseline gap-1.5 sm:gap-2"
            aria-label={`${settings.siteName} 首页`}
          >
            <span className="font-display whitespace-nowrap text-xl leading-none tracking-tight text-black sm:text-3xl">
              {settings.siteName}
            </span>
            <span className="whitespace-nowrap text-[9px] font-medium uppercase tracking-[0.14em] text-[#6F6F6F] sm:text-[10px] sm:tracking-[0.2em]">
              {isHomeCover ? (
                <>
                  <span className="hidden sm:inline">STUDENT JOURNAL</span>
                  <span className="hidden min-[360px]:inline sm:hidden">JOURNAL</span>
                </>
              ) : (
                'WEEKLY'
              )}
            </span>
          </Link>

          <nav
            className="hidden shrink-0 items-center gap-5 md:flex lg:gap-6 xl:gap-8"
            aria-label="主导航"
          >
            <NavLink to="/" end className={({ isActive }) => navLinkClass(isActive)}>
              首页
              <span className="en-label ml-1.5 hidden lg:inline">Home</span>
            </NavLink>
            <NavLink
              to="/subjournals"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              子刊
              <span className="en-label ml-1.5 hidden xl:inline">Journals</span>
            </NavLink>
            <NavLink
              to="/leaderboard"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              榜单
              <span className="en-label ml-1.5 hidden xl:inline">Rankings</span>
            </NavLink>
            <NavLink
              to="/polls"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              投票
              <span className="en-label ml-1.5 hidden xl:inline">Polls</span>
            </NavLink>
            <NavLink
              to="/about"
              className={({ isActive }) => navLinkClass(isActive)}
            >
              关于
              <span className="en-label ml-1.5 hidden xl:inline">About</span>
            </NavLink>
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="nav-underline whitespace-nowrap text-sm text-[#6F6F6F] hover:text-black"
            >
              联系
              <span className="en-label ml-1.5 hidden xl:inline">Contact</span>
            </button>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {!loading && user ? (
              <div className="hidden items-center gap-4 sm:flex">
                {hasAdminAccess(user) ? (
                  <Link
                    to="/admin"
                    className="nav-underline text-sm text-[#6F6F6F] hover:text-black"
                  >
                    后台
                    <span className="en-label ml-1.5 hidden xl:inline">Admin</span>
                  </Link>
                ) : null}
                <Link
                  to="/account"
                  className="nav-underline max-w-28 truncate text-sm text-[#6F6F6F] hover:text-black"
                >
                  {user.nickname}
                </Link>
              </div>
            ) : null}

            <ThemeToggle className="hidden sm:inline-flex" />
            <ThemeToggle compact className="sm:hidden" />

            <Link
              to={writeHref}
              className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-black px-4 py-2.5 text-sm text-white transition-transform hover:scale-[1.03] focus-visible:scale-[1.03] sm:px-6"
            >
              开始投稿
              <span className="en-label ml-2 hidden lg:inline">
                Start writing
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="inline-flex size-10 items-center justify-center rounded-full text-black transition-colors hover:bg-black/5 md:hidden"
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav
            id="mobile-menu"
            aria-label="移动端导航"
            className="mobile-nav-panel absolute inset-x-0 top-full z-20 border-y px-6 py-4 md:hidden"
          >
            <div className="flex flex-col gap-1 text-sm">
              <Link to="/" className="rounded-md px-2 py-2 text-black hover:bg-black/5">
                首页
                <span className="en-label ml-2">Home</span>
              </Link>
              <Link
                to="/subjournals"
                className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                子刊
                <span className="en-label ml-2">Journals</span>
              </Link>
              <Link
                to="/leaderboard"
                className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                榜单
                <span className="en-label ml-2">Rankings</span>
              </Link>
              <Link
                to="/polls"
                className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                投票
                <span className="en-label ml-2">Polls</span>
              </Link>
              <Link
                to="/about"
                className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                关于
                <span className="en-label ml-2">About</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setContactOpen(true);
                }}
                className="rounded-md px-2 py-2 text-left text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                联系
                <span className="en-label ml-2">Contact</span>
              </button>
              <Link
                to="/activities"
                className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                活动
                <span className="en-label ml-2">Activities</span>
              </Link>
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-md px-2 py-2 text-left text-[#6F6F6F] hover:bg-black/5 hover:text-black"
              >
                切换主题（当前：{THEME_LABELS[theme]}）
                <span className="en-label ml-2">Switch theme</span>
              </button>
              {user ? (
                <>
                  <Link
                    to="/mine"
                    className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                  >
                    我的文章
                  </Link>
                  <Link
                    to="/pen-names"
                    className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                  >
                    我的笔名
                  </Link>
                  <Link
                    to="/account"
                    className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                  >
                    账号设置（{user.nickname}）
                  </Link>
                  {hasAdminAccess(user) ? (
                    <Link
                      to="/admin"
                      className="rounded-md px-2 py-2 text-[#6F6F6F] hover:bg-black/5 hover:text-black"
                    >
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
