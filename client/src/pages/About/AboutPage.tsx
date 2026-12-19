import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { settingsApi } from '@client/src/api';
import { CampusAmbient } from '@client/src/components/home/CampusBackdrop';
import { Markdown } from '@client/src/components/ui/markdown';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useSiteSettings } from '@client/src/lib/site-settings';

const AboutPage = () => {
  const { settings } = useSiteSettings();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['site-settings-public'],
    queryFn: () => settingsApi.getPublicSettings(),
    staleTime: 60_000,
  });

  const aboutContent = data?.aboutContent ?? settings.aboutContent;
  const siteName = data?.siteName ?? settings.siteName;

  return (
    <div className="relative isolate overflow-x-clip">
      <CampusAmbient imageIndex={0} />
      <div className="relative z-10 mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <p className="eyebrow">About · Student Journal</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight sm:text-5xl">
          关于「{siteName}」
        </h1>
        <p className="font-display mt-4 text-lg italic leading-snug text-[#6F6F6F]">
          Xiamen No.1 Middle School · Student Journal
        </p>
        <p className="mt-4 text-sm leading-relaxed text-[#6F6F6F]">
          {data?.siteIntro ?? settings.siteIntro}
        </p>

        <div className="mt-10 border-t border-black/10 pt-8">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : isError ? (
            <div>
              <p className="text-sm text-[#6F6F6F]">
                {getApiErrorMessage(error, '关于内容加载失败')}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 rounded-full"
                onClick={() => refetch()}
              >
                <RefreshCw className="size-3.5" />
                重试
              </Button>
            </div>
          ) : aboutContent.trim() ? (
            <Markdown className="article-prose max-w-none">
              {aboutContent}
            </Markdown>
          ) : (
            <p className="text-sm text-[#6F6F6F]">
              管理员还没有填写关于内容。
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AboutPage;
