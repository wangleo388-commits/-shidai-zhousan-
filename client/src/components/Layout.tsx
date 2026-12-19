import { Outlet, useLocation } from 'react-router-dom';
import { SiteFooter } from '@client/src/components/SiteFooter';
import { SiteHeader } from '@client/src/components/SiteHeader';

const Layout = () => {
  const location = useLocation();
  const isHome = location.pathname === '/';

  if (isHome) {
    return <Outlet />;
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col text-foreground">
      <SiteHeader variant="page" />
      <main className="relative z-40 flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
};

export default Layout;
