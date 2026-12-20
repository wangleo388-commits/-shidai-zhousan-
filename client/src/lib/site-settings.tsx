import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_ENTRY_NOTICE,
  DEFAULT_POINT_RULES,
  DEFAULT_SITE_INTRO,
  DEFAULT_SITE_NAME,
  type PublicSettingsResponse,
} from '@shared/api.interface';
import { settingsApi } from '@client/src/api';

const FALLBACK_SETTINGS: PublicSettingsResponse = {
  siteName: DEFAULT_SITE_NAME,
  siteIntro: DEFAULT_SITE_INTRO,
  aboutContent: '',
  contactContent: DEFAULT_CONTACT_CONTENT,
  pointRules: DEFAULT_POINT_RULES,
  entryNotice: DEFAULT_ENTRY_NOTICE,
  announcements: [],
  backgroundImages: [],
};

interface SiteSettingsContextValue {
  settings: PublicSettingsResponse;
  loading: boolean;
  refetch: () => void;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue | null>(
  null,
);

export const SiteSettingsProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['site-settings-public'],
    queryFn: () => settingsApi.getPublicSettings(),
    staleTime: 60_000,
  });

  const settings = data ?? FALLBACK_SETTINGS;

  useEffect(() => {
    document.title = settings.siteName || DEFAULT_SITE_NAME;
  }, [settings.siteName]);

  const value = useMemo<SiteSettingsContextValue>(
    () => ({
      settings,
      loading: isLoading,
      refetch: () => {
        void refetch();
      },
    }),
    [settings, isLoading, refetch],
  );

  return (
    <SiteSettingsContext.Provider value={value}>
      {children}
    </SiteSettingsContext.Provider>
  );
};

export function useSiteSettings(): SiteSettingsContextValue {
  const context = useContext(SiteSettingsContext);
  if (!context) {
    throw new Error('useSiteSettings 必须在 SiteSettingsProvider 内使用');
  }
  return context;
}
