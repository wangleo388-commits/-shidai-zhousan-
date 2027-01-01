import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  ArrowLeft,
  Bold,
  Heading2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  RefreshCw,
  Sigma,
} from 'lucide-react';
import type {
  CreateArticleRequest,
  PenNameItem,
  SubjournalSummary,
  UpdateArticleRequest,
} from '@shared/api.interface';
import { articlesApi, penNamesApi, subjournalsApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
import { Button } from '@client/src/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Image } from '@client/src/components/ui/image';
import { Input } from '@client/src/components/ui/input';
import { Markdown } from '@client/src/components/ui/markdown';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { cn } from '@/lib/utils';

const HTTP_URL_RE = /^https?:\/\/\S+$/i;

const isValidHttpUrl = (value: string): boolean =>
  HTTP_URL_RE.test(value.trim());

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
};

const writeSchema = z.object({
  subjournalId: z.string().min(1, '请选择要投稿的子刊'),
  penNameId: z.string().min(1, '请选择署名笔名'),
  title: z.string().trim().min(1, '请输入标题').max(80, '标题最多 80 个字符'),
  category: z
    .string()
    .trim()
    .min(1, '请输入栏目/分类')
    .max(20, '栏目/分类最多 20 个字符'),
  coverUrl: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || HTTP_URL_RE.test(value),
      '请输入以 http:// 或 https:// 开头的图片链接',
    ),
  content: z
    .string()
    .trim()
    .min(1, '请输入正文')
    .max(50000, '正文最多 50000 个字符'),
});

type WriteValues = z.infer<typeof writeSchema>;

const EMPTY_VALUES: WriteValues = {
  subjournalId: '',
  penNameId: '',
  title: '',
  category: '',
  coverUrl: '',
  content: '',
};

const WriteSkeleton = () => (
  <div className="mx-auto max-w-3xl space-y-5 px-6 py-12 sm:px-8 sm:py-16">
    <Skeleton className="h-4 w-20" />
    <Skeleton className="h-12 w-48" />
    <Skeleton className="h-4 w-2/3" />
    <Skeleton className="h-10 w-full" />
    <Skeleton className="h-10 w-full" />
    <Skeleton className="h-10 w-full" />
    <Skeleton className="h-72 w-full" />
  </div>
);

const EditorToolButton = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    aria-label={label}
    title={label}
    className="inline-flex size-8 items-center justify-center rounded-md text-[#6F6F6F] transition-colors hover:bg-black/5 hover:text-black"
  >
    {children}
  </button>
);

const WritePage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const editMode = Boolean(id);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { user, loading, logout } = useAuth();

  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [initializedKey, setInitializedKey] = useState<string>('');

  const form = useForm<WriteValues>({
    resolver: zodResolver(writeSchema),
    defaultValues: EMPTY_VALUES,
  });

  const contentTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const getContentText = (): string => form.getValues('content') ?? '';

  const commitContent = (next: string, selStart: number, selEnd: number) => {
    form.setValue('content', next, {
      shouldDirty: true,
      shouldValidate: true,
      shouldTouch: true,
    });
    requestAnimationFrame(() => {
      const el = contentTextareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(selStart, selEnd);
    });
  };

  const wrapSelection = (before: string, after: string, placeholder: string) => {
    const el = contentTextareaRef.current;
    const current = getContentText();
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholder;
    const next =
      current.slice(0, start) + before + selected + after + current.slice(end);
    const selStart = start + before.length;
    commitContent(next, selStart, selStart + selected.length);
  };

  const prefixSelectionLines = (prefix: string) => {
    const el = contentTextareaRef.current;
    const current = getContentText();
    const start = el?.selectionStart ?? 0;
    const end = el?.selectionEnd ?? start;
    const lineStart = current.lastIndexOf('\n', start - 1) + 1;
    const lineEndIdx = current.indexOf('\n', end);
    const lineEnd = lineEndIdx === -1 ? current.length : lineEndIdx;
    const block = current.slice(lineStart, lineEnd);
    const lines = block.split('\n');
    const allPrefixed = lines.every((line) => line.startsWith(prefix));
    const nextBlock = allPrefixed
      ? lines.map((line) => line.slice(prefix.length)).join('\n')
      : lines.map((line) => prefix + line).join('\n');
    const next =
      current.slice(0, lineStart) + nextBlock + current.slice(lineEnd);
    commitContent(next, lineStart, lineStart + nextBlock.length);
  };

  const applyFontSize = (size: 'small' | 'medium' | 'large') => {
    const el = contentTextareaRef.current;
    const current = getContentText();
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const rawSelected = current.slice(start, end);
    // 若选中的已经是字号标记，替换其字号而不是重复嵌套
    const existing = rawSelected.match(/^\[([\s\S]+)\]\{\.(small|medium|large)\}$/);
    const inner = existing ? existing[1] : rawSelected || '文字';
    const before = '[';
    const after = `]{.${size}}`;
    const next = current.slice(0, start) + before + inner + after + current.slice(end);
    commitContent(next, start + before.length, start + before.length + inner.length);
  };

  const insertDisplayMath = () => {
    const el = contentTextareaRef.current;
    const current = getContentText();
    const start = el?.selectionStart ?? current.length;
    const end = el?.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || '\\frac{a+b}{c}';
    const prefix =
      start > 0 ? (current[start - 1] === '\n' ? '\n' : '\n\n') : '';
    const suffix =
      end < current.length ? (current[end] === '\n' ? '\n' : '\n\n') : '\n';
    const block = `${prefix}$$\n${selected}\n$$${suffix}`;
    const next = current.slice(0, start) + block + current.slice(end);
    const selStart = start + prefix.length + 3;
    commitContent(next, selStart, selStart + selected.length);
  };

  const isCreator = user?.accountType === 'creator';

  const subjournalsQuery = useQuery({
    queryKey: ['subjournals'],
    queryFn: () => subjournalsApi.listSubjournals(),
    enabled: Boolean(user && isCreator),
  });

  const penNamesQuery = useQuery({
    queryKey: ['my-pen-names'],
    queryFn: () => penNamesApi.listMyPenNames(),
    enabled: Boolean(user && isCreator),
  });

  const articleQuery = useQuery({
    queryKey: ['article', id],
    queryFn: () => articlesApi.getArticle(id),
    enabled: Boolean(editMode && user && isCreator && id),
  });

  const writableSubjournals = useMemo<SubjournalSummary[]>(
    () =>
      (subjournalsQuery.data?.items ?? []).filter(
        (item: SubjournalSummary) =>
          item.status === 'approved' && item.isActive,
      ),
    [subjournalsQuery.data],
  );

  const penNames = useMemo<PenNameItem[]>(
    () => penNamesQuery.data?.items ?? [],
    [penNamesQuery.data],
  );

  const contentValue = useWatch({ control: form.control, name: 'content' });
  const coverUrlValue = useWatch({ control: form.control, name: 'coverUrl' });
  const subjournalValue = useWatch({
    control: form.control,
    name: 'subjournalId',
  });

  const currentArticle = articleQuery.data;

  useEffect(() => {
    if (!user || user.accountType !== 'creator') return;
    if (!subjournalsQuery.data || !penNamesQuery.data) return;
    if (editMode) {
      const current = articleQuery.data;
      if (!current || current.authorId !== user.id) return;
      if (initializedKey === current.id) return;
      form.reset({
        subjournalId: current.subjournalId,
        penNameId: current.penNameId ?? '',
        title: current.title,
        category: current.category,
        coverUrl: current.coverUrl ?? '',
        content: current.content,
      });
      setInitializedKey(current.id);
      return;
    }
    if (initializedKey === 'new') return;
    const requested = searchParams.get('subjournalId') ?? '';
    const matched = writableSubjournals.find(
      (item: SubjournalSummary) => item.id === requested,
    );
    form.reset({
      subjournalId: matched?.id ?? writableSubjournals[0]?.id ?? '',
      penNameId: penNames[0]?.id ?? '',
      title: '',
      category: '',
      coverUrl: '',
      content: '',
    });
    setInitializedKey('new');
  }, [
    user,
    editMode,
    articleQuery.data,
    subjournalsQuery.data,
    penNamesQuery.data,
    writableSubjournals,
    penNames,
    searchParams,
    initializedKey,
    form,
  ]);

  const saveMutation = useMutation({
    mutationFn: (values: WriteValues) => {
      const title = values.title.trim();
      const category = values.category.trim();
      const content = values.content.trim();
      const coverUrl = values.coverUrl.trim();
      if (editMode) {
        const body: UpdateArticleRequest = {
          subjournalId: values.subjournalId,
          penNameId: values.penNameId,
          title,
          category,
          content,
          coverUrl,
        };
        return articlesApi.updateArticle(id, body);
      }
      const body: CreateArticleRequest = {
        subjournalId: values.subjournalId,
        penNameId: values.penNameId,
        title,
        category,
        content,
        coverUrl: coverUrl || undefined,
      };
      return articlesApi.createArticle(body);
    },
    retry: false,
    onSuccess: () => {
      toast.success(
        editMode ? '已保存并重新提交审核' : '已提交，等待管理员审核',
      );
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['subjournals'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      navigate('/mine');
    },
    onError: (error: unknown) => {
      if (getErrorStatus(error) === 401) {
        logout();
        toast.error('登录已过期，请重新登录');
        navigate(
          `/login?redirect=${encodeURIComponent(`${location.pathname}${location.search}`)}`,
          { replace: true },
        );
        return;
      }
      toast.error(
        getApiErrorMessage(
          error,
          editMode ? '保存失败，请稍后重试' : '投稿失败，请稍后重试',
        ),
      );
    },
  });

  const onSubmit: SubmitHandler<WriteValues> = (values) => {
    saveMutation.mutate(values);
  };

  if (loading) {
    return <WriteSkeleton />;
  }

  if (!user) {
    const redirect = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/login?redirect=${encodeURIComponent(redirect)}`}
        replace
      />
    );
  }

  if (user.accountType !== 'creator') {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <PageHeader kicker="Write" title="写文章" />
        <div className="mt-10 border-y border-black/10 py-10">
          <h2 className="font-display text-2xl font-normal tracking-tight">
            浏览账户不能投稿
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6F6F6F]">
            浏览账户可以阅读、点赞和评论。如需投稿，请使用创作账户注册；账号信息可在账号设置中查看。
          </p>
          <Button
            asChild
            className="mt-6 rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
          >
            <Link to="/account">查看账号设置</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (editMode && articleQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <PageHeader kicker="Edit" title="修改文章" />
        <div className="mt-10 border-y border-black/10 py-10">
          <p className="text-sm text-[#6F6F6F]">
            {getApiErrorMessage(articleQuery.error, '这篇文章暂时打不开，请稍后重试。')}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="outline" className="rounded-full">
              <Link to="/mine">
                <ArrowLeft className="size-4" />
                返回我的文章
              </Link>
            </Button>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => articleQuery.refetch()}
            >
              <RefreshCw className="size-4" />
              重试
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (subjournalsQuery.isError || penNamesQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <PageHeader
          kicker={editMode ? 'Edit' : 'Write'}
          title={editMode ? '修改文章' : '写文章'}
        />
        <div className="mt-10 border-y border-black/10 py-10">
          <p className="text-sm text-[#6F6F6F]">
            {getApiErrorMessage(
              subjournalsQuery.error ?? penNamesQuery.error,
              '投稿信息加载失败，请稍后重试。',
            )}
          </p>
          <Button
            variant="outline"
            className="mt-4 rounded-full"
            onClick={() => {
              subjournalsQuery.refetch();
              penNamesQuery.refetch();
            }}
          >
            <RefreshCw className="size-4" />
            重试
          </Button>
        </div>
      </div>
    );
  }

  if (
    subjournalsQuery.isLoading ||
    penNamesQuery.isLoading ||
    (editMode && articleQuery.isLoading)
  ) {
    return <WriteSkeleton />;
  }

  if (
    editMode &&
    currentArticle &&
    currentArticle.authorId !== user.id
  ) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <PageHeader kicker="Edit" title="修改文章" />
        <div className="mt-10 border-y border-black/10 py-10">
          <h2 className="font-display text-2xl font-normal tracking-tight">
            只能编辑自己发布的文章
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6F6F6F]">
            这篇文章的作者不是你，返回文章页继续阅读吧。
          </p>
          <Button
            asChild
            className="mt-6 rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
          >
            <Link to={`/articles/${id}`}>查看文章</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (penNames.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <PageHeader
          kicker={editMode ? 'Edit' : 'Write'}
          title={editMode ? '修改文章' : '写文章'}
        />
        <div className="mt-10 border-y border-black/10 py-10">
          <h2 className="font-display text-2xl font-normal tracking-tight">
            还没有笔名，先创建笔名再投稿
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6F6F6F]">
            每篇文章都需要一个笔名作为署名，创作账户最多可以创建 3 个笔名。
          </p>
          <Button
            asChild
            className="mt-6 rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
          >
            <Link to="/pen-names">去创建笔名</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (writableSubjournals.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <PageHeader
          kicker={editMode ? 'Edit' : 'Write'}
          title={editMode ? '修改文章' : '写文章'}
        />
        <div className="mt-10 border-y border-black/10 py-10">
          <h2 className="font-display text-2xl font-normal tracking-tight">
            还没有可投稿的子刊
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#6F6F6F]">
            目前没有开放投稿的子刊。你可以先去子刊页看看，或申请创建自己的子刊再投稿。
          </p>
          <Button
            asChild
            className="mt-6 rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
          >
            <Link to="/subjournals">去看子刊</Link>
          </Button>
        </div>
      </div>
    );
  }

  const expectedKey = editMode ? id : 'new';
  if (initializedKey !== expectedKey) {
    return <WriteSkeleton />;
  }

  const contentText = typeof contentValue === 'string' ? contentValue : '';
  const coverText = typeof coverUrlValue === 'string' ? coverUrlValue : '';
  const selectedSubjournal = writableSubjournals.find(
    (item: SubjournalSummary) => item.id === subjournalValue,
  );
  const submitting =
    saveMutation.isPending || form.formState.isSubmitting;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
      <Link
        to="/mine"
        className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] transition-colors hover:text-black"
      >
        <ArrowLeft className="size-4" />
        返回我的文章
      </Link>

      <PageHeader
        className="mt-6"
        kicker={editMode ? 'Edit' : 'Write'}
        title={editMode ? '修改文章' : '写文章'}
        description="选择子刊、署名笔名与栏目，写下标题与正文。正文支持 Markdown，提交后需管理员审核通过才会公开。"
      />

      {editMode && currentArticle?.status === 'rejected' ? (
        <div className="mt-8 border-y border-black/10 py-4 text-sm">
          <p className="text-black">
            驳回理由：{currentArticle.rejectReason || '未填写驳回理由'}
          </p>
        </div>
      ) : null}

      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-10 space-y-8"
        >
          <FormField
            control={form.control}
            name="subjournalId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  子刊{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                </FormLabel>
                <FormControl>
                  <div
                    role="radiogroup"
                    aria-label="选择子刊"
                    className="flex flex-wrap gap-2"
                  >
                    {writableSubjournals.map((item: SubjournalSummary) => {
                      const checked = field.value === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          onClick={() => field.onChange(item.id)}
                          onBlur={field.onBlur}
                          className={cn(
                            'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors',
                            checked
                              ? 'border-black bg-black text-white'
                              : 'border-black/15 text-[#6F6F6F] hover:border-black/40 hover:text-black',
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className="inline-block size-2 rounded-full"
                            style={{ backgroundColor: item.themeColor }}
                          />
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                </FormControl>
                {selectedSubjournal ? (
                  <FormDescription>
                    {selectedSubjournal.tagline}
                  </FormDescription>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="penNameId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  署名笔名{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                </FormLabel>
                <FormControl>
                  <div
                    role="radiogroup"
                    aria-label="选择署名笔名"
                    className="flex flex-wrap gap-2"
                  >
                    {penNames.map((item: PenNameItem) => {
                      const checked = field.value === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          onClick={() => field.onChange(item.id)}
                          onBlur={field.onBlur}
                          className={cn(
                            'inline-flex items-center rounded-full border px-4 py-2 text-sm transition-colors',
                            checked
                              ? 'border-black bg-black text-white'
                              : 'border-black/15 text-[#6F6F6F] hover:border-black/40 hover:text-black',
                          )}
                        >
                          {item.name}
                        </button>
                      );
                    })}
                  </div>
                </FormControl>
                <FormDescription>
                  文章会以所选笔名署名。可在「我的笔名」中新增或修改笔名。
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  标题{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                </FormLabel>
                <FormControl>
                  <Input
                    className="font-display h-14 rounded-lg border-black/15 bg-white text-2xl"
                    placeholder="给文章起个标题"
                    maxLength={80}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  栏目/分类{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="如：随笔、诗歌、评论"
                    maxLength={20}
                    className="rounded-lg border-black/15 bg-white"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="space-y-3">
            <FormField
              control={form.control}
              name="coverUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>封面图链接</FormLabel>
                  <FormControl>
                    <Input
                      type="url"
                      inputMode="url"
                      placeholder="https://…（可选）"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    可选，填写 http(s) 图片地址后会显示封面预览。
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {coverText.trim() ? (
              isValidHttpUrl(coverText) ? (
                <div className="overflow-hidden rounded-lg border border-black/10">
                  <Image
                    src={coverText.trim()}
                    alt="封面预览"
                    sizes="(max-width: 768px) 100vw, 720px"
                    className="h-48 w-full object-cover"
                  />
                </div>
              ) : (
                <p className="text-sm text-[#6F6F6F]">
                  封面链接需以 http:// 或 https:// 开头，当前链接无法预览。
                </p>
              )
            ) : null}
          </div>

          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <FormLabel>
                    正文{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <div className="flex items-center gap-4">
                    <div
                      className="inline-flex items-center gap-4 text-xs"
                      role="group"
                      aria-label="正文编辑模式"
                    >
                      <button
                        type="button"
                        aria-pressed={mode === 'edit'}
                        onClick={() => setMode('edit')}
                        className={cn(
                          'pb-0.5 transition-colors',
                          mode === 'edit'
                            ? 'border-b border-black text-black'
                            : 'text-[#6F6F6F] hover:text-black',
                        )}
                      >
                        编辑
                      </button>
                      <button
                        type="button"
                        aria-pressed={mode === 'preview'}
                        onClick={() => setMode('preview')}
                        className={cn(
                          'pb-0.5 transition-colors',
                          mode === 'preview'
                            ? 'border-b border-black text-black'
                            : 'text-[#6F6F6F] hover:text-black',
                        )}
                      >
                        预览
                      </button>
                    </div>
                    <span className="tnum text-xs text-[#6F6F6F]">
                      {contentText.length} 字
                    </span>
                  </div>
                </div>
                <div className={mode === 'edit' ? '' : 'hidden'}>
                  <div className="mb-2 flex flex-wrap items-center gap-1 rounded-lg border border-black/10 bg-white p-1.5">
                    <div className="mr-1 inline-flex items-center gap-0.5 rounded-full border border-black/10 bg-black/[0.02] px-1 py-0.5">
                      <span className="pl-1.5 text-xs text-[#6F6F6F]">字号</span>
                      {(['small', 'medium', 'large'] as const).map((size) => (
                        <button
                          key={size}
                          type="button"
                          title={`将选中文字设为${
                            size === 'small' ? '小' : size === 'large' ? '大' : '中'
                          }字号（预览与正文同步生效）`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => applyFontSize(size)}
                          className="rounded-full px-2 py-0.5 text-xs text-[#6F6F6F] transition-colors hover:bg-black hover:text-white"
                        >
                          {size === 'small'
                            ? '小'
                            : size === 'medium'
                              ? '中'
                              : '大'}
                        </button>
                      ))}
                    </div>
                    <span
                      className="mx-0.5 hidden h-5 w-px bg-black/10 sm:inline-block"
                      aria-hidden="true"
                    />
                    <EditorToolButton
                      label="粗体"
                      onClick={() => wrapSelection('**', '**', '粗体文字')}
                    >
                      <Bold className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="斜体"
                      onClick={() => wrapSelection('*', '*', '斜体文字')}
                    >
                      <Italic className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="二级标题"
                      onClick={() => prefixSelectionLines('## ')}
                    >
                      <Heading2 className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="引用"
                      onClick={() => prefixSelectionLines('> ')}
                    >
                      <Quote className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="无序列表"
                      onClick={() => prefixSelectionLines('- ')}
                    >
                      <List className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="有序列表"
                      onClick={() => prefixSelectionLines('1. ')}
                    >
                      <ListOrdered className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="链接"
                      onClick={() => wrapSelection('[', '](https://)', '链接文字')}
                    >
                      <Link2 className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="行内公式（$...$，支持 KaTeX/LaTeX）"
                      onClick={() => wrapSelection('$', '$', 'E = mc^2')}
                    >
                      <Sigma className="size-3.5" />
                    </EditorToolButton>
                    <EditorToolButton
                      label="块级公式（$$...$$，居中独立一行，支持 KaTeX/LaTeX）"
                      onClick={insertDisplayMath}
                    >
                      <span className="text-xs font-semibold leading-none">
                        fx
                      </span>
                    </EditorToolButton>
                  </div>
                  <FormControl>
                    <Textarea
                      {...field}
                      ref={(node) => {
                        field.ref(node);
                        contentTextareaRef.current = node;
                      }}
                      className="min-h-[360px] resize-y rounded-lg border-black/15 bg-white font-sans text-base leading-relaxed"
                      placeholder="在这里写下正文，支持 Markdown 语法、$KaTeX公式$、字号标记 [文字]{.large}…"
                    />
                  </FormControl>
                </div>
                {mode === 'preview' ? (
                  <div className="min-h-[360px] rounded-lg border border-black/10 bg-white p-6">
                    {contentText.trim() ? (
                      <Markdown className="article-prose max-w-none">
                        {contentText}
                      </Markdown>
                    ) : (
                      <p className="text-sm text-[#6F6F6F]">
                        还没有正文，切回编辑开始写吧。
                      </p>
                    )}
                  </div>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-black/10 pt-6">
            <Button asChild variant="ghost" className="rounded-full">
              <Link to="/mine">取消</Link>
            </Button>
            <Button
              type="submit"
              className="rounded-full bg-black px-8 text-sm text-white hover:scale-[1.02]"
              disabled={submitting}
            >
              {submitting
                ? editMode
                  ? '保存中…'
                  : '提交中…'
                : editMode
                  ? '保存并重新提交审核'
                  : '提交审核'}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
};

export default WritePage;
