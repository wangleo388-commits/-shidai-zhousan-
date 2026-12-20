import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import { RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type {
  AdminSettingsResponse,
  UpdateSettingsRequest,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { BackgroundImagesPanel } from './BackgroundImagesPanel';

const weightField = z
  .string()
  .trim()
  .refine((text) => {
    if (!/^\d+(\.\d+)?$/.test(text)) return false;
    const value = Number(text);
    return Number.isFinite(value) && value >= 0 && value <= 1000;
  }, '请输入 0-1000 的数字，可带小数');

const settingsSchema = z.object({
  siteName: z
    .string()
    .trim()
    .min(1, '请输入站点名称')
    .max(30, '站点名称最多 30 字'),
  siteIntro: z
    .string()
    .trim()
    .min(1, '请输入网站介绍')
    .max(500, '网站介绍最多 500 字'),
  aboutContent: z.string().max(20000, '关于页面内容最多 20000 字'),
  contactContent: z.string().max(2000, '联系文本最多 2000 字'),
  article: weightField,
  like: weightField,
  comment: weightField,
  view: weightField,
});

type SettingsValues = z.input<typeof settingsSchema>;

interface HttpErrorShape {
  response?: { status?: number };
}

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  const shape = error as HttpErrorShape;
  return typeof shape.response?.status === 'number'
    ? shape.response.status
    : undefined;
};

const toFormValues = (settings: AdminSettingsResponse): SettingsValues => ({
  siteName: settings.siteName,
  siteIntro: settings.siteIntro,
  aboutContent: settings.aboutContent,
  contactContent: settings.contactContent,
  article: String(settings.pointRules.article),
  like: String(settings.pointRules.like),
  comment: String(settings.pointRules.comment),
  view: String(settings.pointRules.view),
});

const SettingsForm = ({ settings }: { settings: AdminSettingsResponse }) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();

  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: toFormValues(settings),
  });
  const { reset } = form;

  useEffect(() => {
    reset(toFormValues(settings));
  }, [settings, reset]);

  const saveMutation = useMutation({
    mutationFn: (body: UpdateSettingsRequest) =>
      adminApi.updateSettings(body),
    retry: false,
    onSuccess: () => {
      toast.success('站点设置已保存');
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['site-settings-public'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate('/login?redirect=%2Fadmin');
        return;
      }
      toast.error(
        getApiErrorMessage(mutationError, '保存设置失败，请稍后重试'),
      );
    },
  });

  const onSubmit: SubmitHandler<SettingsValues> = (values) => {
    const request: UpdateSettingsRequest = {
      siteName: values.siteName.trim(),
      siteIntro: values.siteIntro.trim(),
      aboutContent: values.aboutContent,
      contactContent: values.contactContent,
      pointRules: {
        article: Number(values.article),
        like: Number(values.like),
        comment: Number(values.comment),
        view: Number(values.view),
      },
    };
    saveMutation.mutate(request);
  };

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-10"
      >
        <section aria-labelledby="settings-site-heading">
          <p className="eyebrow">Site Information</p>
          <h2
            id="settings-site-heading"
            className="font-display mt-2 text-2xl tracking-tight text-black"
          >
            站点信息
          </h2>
          <p className="mt-2 text-sm text-[#6F6F6F]">
            站名与介绍会展示在首页与页头，保存后立即生效。
          </p>

          <div className="mt-6 space-y-5">
            <FormField
              control={form.control}
              name="siteName"
              render={({ field }) => (
                <FormItem className="sm:w-80">
                  <FormLabel>
                    站点名称{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                    <span className="en-label ml-2 hidden sm:inline">
                      Site name
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="时代周三"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="siteIntro"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    网站介绍{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                    <span className="en-label ml-2 hidden sm:inline">
                      Site intro
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={3}
                      placeholder="一句话介绍这份刊物"
                      className="min-h-20 rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <p className="text-xs text-[#6F6F6F]">
                    显示在首页大标题下方
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="aboutContent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    关于页面内容
                    <span className="en-label ml-2 hidden sm:inline">
                      About page
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={10}
                      placeholder="支持 Markdown"
                      className="min-h-56 rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <p className="text-xs text-[#6F6F6F]">
                    显示在 /about 页面，支持 Markdown
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contactContent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    联系文本
                    <span className="en-label ml-2 hidden sm:inline">
                      Contact text
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      rows={6}
                      placeholder="填写联系方式、留言方式等，空行分段"
                      className="min-h-36 rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <p className="text-xs text-[#6F6F6F]">
                    显示在页头「联系」弹窗里，空行分段
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        <section aria-labelledby="settings-points-heading">
          <p className="eyebrow">Point Weights</p>
          <h2
            id="settings-points-heading"
            className="font-display mt-2 text-2xl tracking-tight text-black"
          >
            积分权重
          </h2>
          <p className="mt-2 text-sm text-[#6F6F6F]">
            积分权重修改后，创作榜会按新权重实时重算。
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="article"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>文章审核通过（每篇）</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="10"
                      className="tnum rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="like"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>被点赞（每个）</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="1"
                      className="tnum rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="comment"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>被评论（每条）</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="2"
                      className="tnum rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="view"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>浏览量（每次）</FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0.5"
                      className="tnum rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        <div>
          <Button
            type="submit"
            disabled={saveMutation.isPending}
            className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
          >
            {saveMutation.isPending ? '保存中…' : '保存设置'}
            <span className="en-label ml-2 hidden sm:inline">Save settings</span>
          </Button>
        </div>
      </form>
    </Form>
  );
};

export const SettingsPanel = () => {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminApi.getSettings(),
  });

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div>
          <Skeleton className="h-7 w-32" />
          <Skeleton className="mt-3 h-4 w-72" />
          <Skeleton className="mt-6 h-9 w-full sm:w-80" />
          <Skeleton className="mt-4 h-24 w-full" />
          <Skeleton className="mt-4 h-48 w-full" />
        </div>
        <div>
          <Skeleton className="h-7 w-28" />
          <Skeleton className="mt-3 h-4 w-64" />
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {[0, 1, 2, 3].map((cell) => (
              <div key={cell}>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-2 h-9 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="border-l-2 border-black py-6 pl-4">
        <p className="text-sm text-black">
          {getApiErrorMessage(error, '站点设置加载失败，请稍后重试')}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4 rounded-full border-black/15"
          onClick={() => refetch()}
        >
          <RefreshCw className="size-3.5" />
          重试
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-14">
      <BackgroundImagesPanel />
      <SettingsForm settings={data} />
    </div>
  );
};
