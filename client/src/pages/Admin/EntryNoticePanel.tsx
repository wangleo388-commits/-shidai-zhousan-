import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import { Eye, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type {
  EntryNotice,
  UpdateEntryNoticeRequest,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import { EntryNoticeDialogView } from '@client/src/components/EntryNoticeModal';
import { Button } from '@client/src/components/ui/button';
import { Checkbox } from '@client/src/components/ui/checkbox';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Switch } from '@client/src/components/ui/switch';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';
import { useSiteSettings } from '@client/src/lib/site-settings';

const entryNoticeSchema = z
  .object({
    enabled: z.boolean(),
    title: z.string().trim().max(80, '标题最多 80 字'),
    content: z.string().trim().max(4000, '正文最多 4000 字'),
    bumpVersion: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.enabled && !data.title) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['title'],
        message: '启用入站公告时请输入标题',
      });
    }
    if (data.enabled && !data.content) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['content'],
        message: '启用入站公告时请输入正文',
      });
    }
  });

type EntryNoticeFormValues = z.input<typeof entryNoticeSchema>;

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

export const EntryNoticePanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { settings: publicSettings } = useSiteSettings();
  const [previewOpen, setPreviewOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => adminApi.getSettings(),
  });

  const entryNotice = data?.entryNotice;

  const form = useForm<EntryNoticeFormValues>({
    resolver: zodResolver(entryNoticeSchema),
    defaultValues: {
      enabled: false,
      title: '',
      content: '',
      bumpVersion: true,
    },
  });

  useEffect(() => {
    if (!entryNotice) return;
    form.reset({
      enabled: entryNotice.enabled,
      title: entryNotice.title,
      content: entryNotice.content,
      bumpVersion: true,
    });
  }, [entryNotice, form]);

  const saveMutation = useMutation({
    mutationFn: (body: UpdateEntryNoticeRequest) =>
      adminApi.updateEntryNotice(body),
    retry: false,
    onSuccess: (updated) => {
      toast.success(
        updated.enabled
          ? `入站必读公告已发布（v${updated.version}）`
          : '入站必读公告已关闭',
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'audit-logs'] });
      queryClient.invalidateQueries({ queryKey: ['site-settings-public'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate('/login?redirect=%2Fadmin');
        return;
      }
      toast.error(
        getApiErrorMessage(mutationError, '保存入站必读公告失败，请稍后重试'),
      );
    },
  });

  const onSubmit: SubmitHandler<EntryNoticeFormValues> = (values) => {
    saveMutation.mutate({
      enabled: values.enabled,
      title: values.title.trim(),
      content: values.content.trim(),
      bumpVersion: values.bumpVersion,
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-3xl space-y-5">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-36 w-full" />
      </div>
    );
  }

  if (isError || !entryNotice) {
    return (
      <div className="py-6">
        <p className="text-sm text-[#6F6F6F]">
          {getApiErrorMessage(error, '入站必读公告加载失败')}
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
    );
  }

  const watched = form.watch();
  const previewNotice: EntryNotice = {
    enabled: true,
    title: watched.title.trim() || '入站必读公告',
    content: watched.content.trim() || '（在此预览公告正文内容）',
    version: watched.bumpVersion
      ? entryNotice.version + 1
      : Math.max(entryNotice.version, 1),
    updatedAt: new Date().toISOString(),
  };

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/10 pb-5">
        <div>
          <p className="eyebrow">Entry Notice</p>
          <h2 className="font-display mt-2 text-2xl font-normal tracking-tight">
            入站必读公告
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#6F6F6F]">
            开启后，访客首次进入站点或公告更新版本时，需先阅读并点击「我已知晓」才能继续浏览。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6F6F6F]">
          <span className="rounded-full border border-black/10 bg-black/[0.03] px-3 py-1">
            {entryNotice.enabled ? '已启用' : '未启用'}
          </span>
          <span className="tnum rounded-full border border-black/10 bg-black/[0.03] px-3 py-1">
            当前版本 v{entryNotice.version}
          </span>
          {entryNotice.updatedAt ? (
            <span className="tnum">
              上次更新 {formatDateTime(entryNotice.updatedAt)}
            </span>
          ) : null}
        </div>
      </div>

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-6 space-y-6"
        >
          <FormField
            control={form.control}
            name="enabled"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between gap-4 rounded-xl border border-black/10 bg-black/[0.015] p-4">
                <div className="space-y-1">
                  <FormLabel className="text-sm font-medium text-black">
                    启用入站必读弹窗
                  </FormLabel>
                  <FormDescription className="text-xs text-[#6F6F6F]">
                    关闭后访客可直接浏览网站，历史版本与正文内容会被保留。
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>公告标题</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    maxLength={80}
                    placeholder="例如：欢迎阅读《时代周三》· 投稿与社区守则"
                    className="rounded-lg"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <FormLabel>公告正文</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    rows={8}
                    maxLength={4000}
                    placeholder="支持空行分段。建议简明说明刊物定位、投稿须知、评论礼仪或近期重要通知。"
                    className="resize-y rounded-lg leading-relaxed"
                  />
                </FormControl>
                <FormDescription className="text-xs text-[#6F6F6F]">
                  已输入 {field.value.length} / 4000 字；双击回车（空行）会自动分段排版。
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="bumpVersion"
            render={({ field }) => (
              <FormItem className="flex flex-row items-start gap-3 space-y-0">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                  />
                </FormControl>
                <div className="space-y-1 leading-none">
                  <FormLabel className="text-sm font-normal">
                    作为新版本推送（版本号 +1）
                  </FormLabel>
                  <FormDescription className="text-xs text-[#6F6F6F]">
                    勾选后，此前已点击过「我已知晓」的访客下次打开网页时会再次看到最新公告并需重新确认。
                  </FormDescription>
                </div>
              </FormItem>
            )}
          />

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              type="submit"
              disabled={saveMutation.isPending}
              className="editorial-cta rounded-full bg-black px-7 text-sm text-white"
            >
              {saveMutation.isPending ? '保存中…' : '保存并应用'}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="size-4" />
              预览弹窗效果
            </Button>
          </div>
        </form>
      </Form>

      {previewOpen ? (
        <EntryNoticeDialogView
          notice={previewNotice}
          siteName={data?.siteName || publicSettings.siteName}
          preview
          onAcknowledge={() => setPreviewOpen(false)}
        />
      ) : null}
    </div>
  );
};
