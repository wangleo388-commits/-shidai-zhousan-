import React, {
  lazy,
  Suspense,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { accessLogApi } from '@client/src/api';
import Layout from './components/Layout';
import NotFound from './pages/NotFound/NotFound';
import HomePage from '@client/src/pages/Home';
import { AuthProvider } from '@client/src/lib/auth';
import { SiteSettingsProvider } from '@client/src/lib/site-settings';
import { ThemeProvider } from '@client/src/lib/theme';
import { EntryNoticeModal } from '@client/src/components/EntryNoticeModal';
import { SnowLayer } from '@client/src/components/SnowLayer';
import { ChristmasLayer } from '@client/src/components/christmas/ChristmasLayer';
import { NewYearLayer } from '@client/src/components/newyear/NewYearLayer';

const ArticlesPage = lazy(() => import('@client/src/pages/Articles'));
const ArticleDetailPage = lazy(
  () => import('@client/src/pages/ArticleDetail'),
);
const SubjournalsPage = lazy(() => import('@client/src/pages/Subjournals'));
const SubjournalDetailPage = lazy(
  () => import('@client/src/pages/SubjournalDetail'),
);
const LeaderboardPage = lazy(() => import('@client/src/pages/Leaderboard'));
const ActivitiesPage = lazy(() => import('@client/src/pages/Activities'));
const PollsPage = lazy(() => import('@client/src/pages/Polls'));
const JournalPage = lazy(() => import('@client/src/pages/Journal'));
const JournalIssueDetailPage = lazy(
  () => import('@client/src/pages/Journal/JournalIssueDetailPage'),
);
const AboutPage = lazy(() => import('@client/src/pages/About'));
const UserProfilePage = lazy(() => import('@client/src/pages/UserProfile'));
const LoginPage = lazy(() => import('@client/src/pages/Login'));
const RegisterPage = lazy(() => import('@client/src/pages/Register'));
const WritePage = lazy(() => import('@client/src/pages/Write'));
const MinePage = lazy(() => import('@client/src/pages/Mine'));
const PenNamesPage = lazy(() => import('@client/src/pages/PenNames'));
const AccountPage = lazy(() => import('@client/src/pages/Account'));
const AdminPage = lazy(() => import('@client/src/pages/Admin'));
const NotificationsPage = lazy(() => import('@client/src/pages/Notifications'));

const PageFallback = () => (
  <div className="mx-auto max-w-7xl space-y-4 px-6 py-12 sm:px-8">
    <Skeleton className="h-10 w-1/3" />
    <Skeleton className="h-4 w-2/3" />
    <Skeleton className="h-24 w-full" />
    <Skeleton className="h-24 w-full" />
    <Skeleton className="h-24 w-full" />
  </div>
);

const page = (node: ReactNode) => (
  <Suspense fallback={<PageFallback />}>{node}</Suspense>
);

const VisitTracker = () => {
  const location = useLocation();
  const lastPathRef = useRef<string>('');

  useEffect(() => {
    const path = location.pathname;
    if (path === lastPathRef.current) return;
    lastPathRef.current = path;
    accessLogApi.recordVisit(path).catch(() => {});
  }, [location.pathname]);

  return null;
};

const RoutesComponent = () => {
  return (
    <AuthProvider>
      <ThemeProvider>
        <SiteSettingsProvider>
          <VisitTracker />
          <SnowLayer />
          <ChristmasLayer />
          <NewYearLayer />
          <EntryNoticeModal />
          <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="articles" element={page(<ArticlesPage />)} />
            <Route path="articles/:id" element={page(<ArticleDetailPage />)} />
            <Route path="subjournals" element={page(<SubjournalsPage />)} />
            <Route
              path="subjournals/:id"
              element={page(<SubjournalDetailPage />)}
            />
            <Route path="leaderboard" element={page(<LeaderboardPage />)} />
            <Route path="activities" element={page(<ActivitiesPage />)} />
            <Route path="polls" element={page(<PollsPage />)} />
            <Route path="journal" element={page(<JournalPage />)} />
            <Route path="journal/:id" element={page(<JournalIssueDetailPage />)} />
            <Route path="about" element={page(<AboutPage />)} />
            <Route path="users/:id" element={page(<UserProfilePage />)} />
            <Route path="login" element={page(<LoginPage />)} />
            <Route path="register" element={page(<RegisterPage />)} />
            <Route path="write" element={page(<WritePage />)} />
            <Route path="write/:id" element={page(<WritePage />)} />
            <Route path="mine" element={page(<MinePage />)} />
            <Route path="pen-names" element={page(<PenNamesPage />)} />
            <Route path="account" element={page(<AccountPage />)} />
            <Route path="admin" element={page(<AdminPage />)} />
            <Route path="notifications" element={page(<NotificationsPage />)} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
        </SiteSettingsProvider>
      </ThemeProvider>
    </AuthProvider>
  );
};

export default RoutesComponent;
