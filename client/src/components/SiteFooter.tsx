import { useSiteSettings } from '@client/src/lib/site-settings';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';

export const SiteFooter = () => {
  const { settings } = useSiteSettings();
  return (
    <footer className="relative z-40 w-full border-t border-black/10 bg-background/85 px-6 py-6 text-center text-xs font-normal text-black/60 backdrop-blur-sm">
      {settings.siteName} · 学生文学刊物
      <span className="en-label ml-2">Student Journal</span>
      <span className="mx-2 text-black/30">·</span>
      模板致谢
      <span className="en-label ml-1.5">Template by</span>{' '}
      <UniversalLink
        to="https://motionsites.co"
        target="_blank"
        rel="noopener"
        className="underline decoration-1 underline-offset-2 hover:decoration-2 focus:decoration-2"
      >
        motionsites.co
      </UniversalLink>
    </footer>
  );
};
