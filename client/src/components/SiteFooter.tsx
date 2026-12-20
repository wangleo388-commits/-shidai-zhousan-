import { useSiteSettings } from '@client/src/lib/site-settings';

export const SiteFooter = () => {
  const { settings } = useSiteSettings();
  return (
    <footer className="relative z-40 w-full border-t border-black/10 bg-background/85 px-6 py-6 text-center text-xs font-normal text-black/60 backdrop-blur-sm">
      {settings.siteName} · 学生文学刊物
      <span className="en-label ml-2">Student Journal</span>
      <span className="mx-2 text-black/30">·</span>
      致谢 2027 届全体三班同学
    </footer>
  );
};
