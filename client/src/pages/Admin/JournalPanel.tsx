import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  FileText,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

import { journalApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Textarea } from '@client/src/components/ui/textarea';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { formatDateTime } from '@client/src/lib/format';
import {
  JOURNAL_ISSUE_STATUS_LABELS,
  type JournalArticleOption,
  type JournalIssueDetail,
  type JournalIssueStatus,
  type SaveJournalIssueRequest,
} from '@shared/api.interface';

type SelectedArticle = Pick<
  JournalArticleOption,
  | 'id'
  | 'title'
  | 'subjournalName'
  | 'subjournalColor'
  | 'authorNickname'
  | 'penName'
>;

interface FormState {
  issueNo: string;
  title: string;
  description: string;
  status: JournalIssueStatus;
  publishedAt: string;
  pdfName: string | null;
  pdfOriginalName: string | null;
  pdfSize: number | null;
  articleIds: string[];
}

function toLocalDateTimeInput(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatFileSize(size: number | null): string {
  if (!size) return '';
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function buildInitialForm(
  issue?: JournalIssueDetail,
  nextIssueNo = 1,
): FormState {
  return {
    issueNo: String(issue?.issueNo ?? nextIssueNo),
    title: issue?.title ?? '',
    description: issue?.description ?? '',
    status: issue?.status ?? 'draft',
    publishedAt: toLocalDateTimeInput(issue?.publishedAt),
    pdfName: issue?.pdfName ?? null,
    pdfOriginalName: issue?.pdfOriginalName ?? null,
    pdfSize: issue?.pdfSize ?? null,
    articleIds: issue?.articles.map((article) => article.id) ?? [],
  };
}

export function JournalPanel() {
  const queryClient = useQueryClient();
  const [editorIssueId, setEditorIssueId] = useState<string | null | 'new'>(
    null,
  );

  const issuesQuery = useQuery({
    queryKey: ['admin-journal-issues'],
    queryFn: journalApi.adminListJournalIssues,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => journalApi.deleteJournalIssue(id),
    onSuccess: async () => {
      toast.success('总刊已删除');
      setEditorIssueId(null);
      await queryClient.invalidateQueries({ queryKey: ['admin-journal-issues'] });
      await queryClient.invalidateQueries({ queryKey: ['journal-issues'] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '删除失败')),
  });

  const issues = issuesQuery.data?.items ?? [];
  const nextIssueNo = useMemo(
    () => issues.reduce((max, issue) => Math.max(max, issue.issueNo), 0) + 1,
    [issues],
  );

  if (editorIssueId) {
    return (
      <JournalEditor
        issueId={editorIssueId === 'new' ? null : editorIssueId}
        nextIssueNo={nextIssueNo}
        onCancel={() => setEditorIssueId(null)}
        onSaved={async () => {
          setEditorIssueId(null);
          await queryClient.invalidateQueries({ queryKey: ['admin-journal-issues'] });
          await queryClient.invalidateQueries({ queryKey: ['journal-issues'] });
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl">《时代周三》总刊</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            仅管理员可发布。每期选择子刊文章并上传 PDF，入选文章会显示转载印章。
          </p>
        </div>
        <Button onClick={() => setEditorIssueId('new')}>
          <Plus className="size-4" />
          新建刊期
        </Button>
      </div>

      {issuesQuery.isLoading ? (
        <div className="grid gap-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : null}

      {issuesQuery.isError ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-sm">
          {getApiErrorMessage(issuesQuery.error, '总刊列表加载失败')}
        </div>
      ) : null}

      {!issuesQuery.isLoading && issues.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          还没有总刊，点击“新建刊期”开始汇编第一期。
        </div>
      ) : null}

      <div className="grid gap-4">
        {issues.map((issue) => (
          <article
            key={issue.id}
            className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold tracking-[0.18em] text-primary">
                  第 {issue.issueNo} 期
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    issue.status === 'published'
                      ? 'bg-emerald-500/10 text-emerald-700'
                      : 'bg-amber-500/10 text-amber-700'
                  }`}
                >
                  {JOURNAL_ISSUE_STATUS_LABELS[issue.status]}
                </span>
              </div>
              <h3 className="font-display mt-2 truncate text-xl">
                {issue.title}
              </h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {issue.articleCount} 篇文章
                {issue.pdfOriginalName ? ` · ${issue.pdfOriginalName}` : ' · 未上传 PDF'}
                {issue.status === 'published'
                  ? ` · 发布于 ${formatDateTime(issue.publishedAt)}`
                  : ` · 创建于 ${formatDateTime(issue.createdAt)}`}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditorIssueId(issue.id)}
              >
                <Pencil className="size-4" />
                编辑
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  if (
                    window.confirm(
                      `确定删除第 ${issue.issueNo} 期《${issue.title}》吗？文章本身不会删除，但转载印章会一并移除。`,
                    )
                  ) {
                    deleteMutation.mutate(issue.id);
                  }
                }}
              >
                <Trash2 className="size-4" />
                删除
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

interface EditorProps {
  issueId: string | null;
  nextIssueNo: number;
  onCancel: () => void;
  onSaved: () => Promise<void> | void;
}

function JournalEditor({ issueId, nextIssueNo, onCancel, onSaved }: EditorProps) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [form, setForm] = useState<FormState>(() =>
    buildInitialForm(undefined, nextIssueNo),
  );
  const [selectedMap, setSelectedMap] = useState<Record<string, SelectedArticle>>({});
  const [hydrated, setHydrated] = useState(!issueId);

  const detailQuery = useQuery({
    queryKey: ['admin-journal-issue', issueId],
    queryFn: () => journalApi.adminGetJournalIssue(issueId as string),
    enabled: Boolean(issueId),
  });

  const articleOptionsQuery = useQuery({
    queryKey: ['journal-article-options', search],
    queryFn: () => journalApi.listJournalArticleOptions(search),
  });

  useEffect(() => {
    if (!issueId || !detailQuery.data || hydrated) return;
    const detail = detailQuery.data;
    setForm(buildInitialForm(detail));
    setSelectedMap(
      Object.fromEntries(detail.articles.map((article) => [article.id, article])),
    );
    setHydrated(true);
  }, [detailQuery.data, hydrated, issueId]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: SaveJournalIssueRequest = {
        issueNo: Number(form.issueNo),
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        status: form.status,
        publishedAt:
          form.status === 'published'
            ? form.publishedAt
              ? new Date(form.publishedAt).toISOString()
              : null
            : null,
        pdfName: form.pdfName || undefined,
        pdfOriginalName: form.pdfOriginalName || undefined,
        pdfSize: form.pdfSize || undefined,
        articleIds: form.articleIds,
      };
      if (issueId) {
        return journalApi.updateJournalIssue(issueId, payload);
      }
      return journalApi.createJournalIssue(payload);
    },
    onSuccess: async () => {
      toast.success(issueId ? '总刊已保存' : '总刊已创建');
      await queryClient.invalidateQueries({ queryKey: ['admin-journal-issues'] });
      await queryClient.invalidateQueries({ queryKey: ['journal-issues'] });
      await onSaved();
    },
    onError: (error) => toast.error(getApiErrorMessage(error, '保存失败')),
  });

  const pdfMutation = useMutation({
    mutationFn: (file: File) => journalApi.uploadJournalPdf(file),
    onSuccess: (result) => {
      setForm((current) => ({
        ...current,
        pdfName: result.pdfName,
        pdfOriginalName: result.pdfOriginalName,
        pdfSize: result.pdfSize,
      }));
      toast.success('PDF 已上传');
    },
    onError: (error) => toast.error(getApiErrorMessage(error, 'PDF 上传失败')),
  });

  const options = articleOptionsQuery.data?.items ?? [];
  const selectedArticles = form.articleIds
    .map((id) => selectedMap[id])
    .filter((item): item is SelectedArticle => Boolean(item));

  const updateForm = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleArticle = (article: JournalArticleOption) => {
    setSelectedMap((current) => ({ ...current, [article.id]: article }));
    setForm((current) => {
      const exists = current.articleIds.includes(article.id);
      return {
        ...current,
        articleIds: exists
          ? current.articleIds.filter((id) => id !== article.id)
          : [...current.articleIds, article.id],
      };
    });
  };

  const moveArticle = (index: number, direction: -1 | 1) => {
    setForm((current) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.articleIds.length) return current;
      const ids = [...current.articleIds];
      [ids[index], ids[targetIndex]] = [ids[targetIndex], ids[index]];
      return { ...current, articleIds: ids };
    });
  };

  const removeArticle = (id: string) => {
    setForm((current) => ({
      ...current,
      articleIds: current.articleIds.filter((item) => item !== id),
    }));
  };

  const validate = (): string | null => {
    if (!Number.isInteger(Number(form.issueNo)) || Number(form.issueNo) <= 0) {
      return '请填写正确的期号';
    }
    if (!form.title.trim()) return '请填写刊期标题';
    if (form.status === 'published' && !form.pdfName) {
      return '发布前必须上传本期 PDF';
    }
    if (form.status === 'published' && form.articleIds.length === 0) {
      return '发布前至少选择一篇文章';
    }
    return null;
  };

  if (issueId && (detailQuery.isLoading || !hydrated)) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        const error = validate();
        if (error) {
          toast.error(error);
          return;
        }
        saveMutation.mutate();
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl">
            {issueId ? `编辑第 ${form.issueNo} 期` : `新建第 ${nextIssueNo} 期`}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            草稿仅管理员可见；发布后用户可在“总刊”页面阅读。
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onCancel}>
          返回列表
        </Button>
      </div>

      <section className="grid gap-4 rounded-2xl border bg-card p-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="journal-issue-no">期号</Label>
          <Input
            id="journal-issue-no"
            type="number"
            min={1}
            value={form.issueNo}
            onChange={(event) => updateForm('issueNo', event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="journal-status">状态</Label>
          <select
            id="journal-status"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={form.status}
            onChange={(event) =>
              updateForm('status', event.target.value as JournalIssueStatus)
            }
          >
            <option value="draft">草稿</option>
            <option value="published">发布</option>
          </select>
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="journal-title">标题</Label>
          <Input
            id="journal-title"
            value={form.title}
            placeholder="例如：时代周三 · 2027 届三班精选"
            onChange={(event) => updateForm('title', event.target.value)}
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="journal-description">本期说明</Label>
          <Textarea
            id="journal-description"
            rows={4}
            value={form.description}
            placeholder="介绍本期主题、编者按或目录说明"
            onChange={(event) => updateForm('description', event.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="journal-published-at">定时/实际发布时间（可选）</Label>
          <Input
            id="journal-published-at"
            type="datetime-local"
            value={form.publishedAt}
            disabled={form.status !== 'published'}
            onChange={(event) => updateForm('publishedAt', event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            发布状态下留空，将使用当前时间。
          </p>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-xl">总刊 PDF</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              支持 PDF，最大 25MB，文件会保存在网站数据库中。
            </p>
          </div>
          <div>
            <input
              id="journal-pdf"
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) pdfMutation.mutate(file);
                event.target.value = '';
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={pdfMutation.isPending}
              onClick={() => document.getElementById('journal-pdf')?.click()}
            >
              <Upload className="size-4" />
              {pdfMutation.isPending ? '上传中…' : form.pdfName ? '重新上传' : '上传 PDF'}
            </Button>
          </div>
        </div>
        {form.pdfName ? (
          <div className="flex items-center gap-3 rounded-xl bg-muted/50 px-4 py-3 text-sm">
            <FileText className="size-5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{form.pdfOriginalName}</p>
              <p className="text-xs text-muted-foreground">
                {formatFileSize(form.pdfSize)} · 已保存
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  pdfName: null,
                  pdfOriginalName: null,
                  pdfSize: null,
                }))
              }
            >
              <X className="size-4" />
            </Button>
          </div>
        ) : null}
      </section>

      <section className="grid gap-5 rounded-2xl border bg-card p-5 lg:grid-cols-2">
        <div>
          <h3 className="font-display text-xl">从已审核文章中选择</h3>
          <Input
            className="mt-3"
            placeholder="搜索标题、作者或子刊"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="mt-4 max-h-[26rem] space-y-2 overflow-y-auto pr-1">
            {articleOptionsQuery.isLoading ? (
              Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-16 rounded-xl" />
              ))
            ) : options.length === 0 ? (
              <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                没有符合条件的已发布文章。
              </p>
            ) : (
              options.map((article) => {
                const checked = form.articleIds.includes(article.id);
                return (
                  <label
                    key={article.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                      checked
                        ? 'border-primary/40 bg-primary/5'
                        : 'hover:bg-muted/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-[var(--primary)]"
                      checked={checked}
                      onChange={() => toggleArticle(article)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {article.title}
                      </span>
                      <span className="mt-1 block truncate text-xs text-muted-foreground">
                        {article.subjournalName} · {article.penName || article.authorNickname}
                      </span>
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>

        <div>
          <h3 className="font-display text-xl">
            本期目录顺序（{selectedArticles.length}）
          </h3>
          <div className="mt-4 max-h-[26rem] space-y-2 overflow-y-auto pr-1">
            {selectedArticles.length === 0 ? (
              <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                尚未选择文章。勾选左侧文章后，会按选择顺序生成目录。
              </p>
            ) : (
              selectedArticles.map((article, index) => (
                <div
                  key={article.id}
                  className="flex items-center gap-3 rounded-xl border bg-background p-3"
                >
                  <span className="tnum w-7 text-sm text-primary">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{article.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {article.subjournalName}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      disabled={index === 0}
                      onClick={() => moveArticle(index, -1)}
                      aria-label="上移"
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      disabled={index === selectedArticles.length - 1}
                      onClick={() => moveArticle(index, 1)}
                      aria-label="下移"
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-destructive"
                      onClick={() => removeArticle(article.id)}
                      aria-label="移除"
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      <div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-2xl border bg-background/90 p-4 shadow-lg backdrop-blur-xl sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          取消
        </Button>
        <Button type="submit" disabled={saveMutation.isPending || pdfMutation.isPending}>
          <BookOpen className="size-4" />
          {saveMutation.isPending ? '保存中…' : issueId ? '保存修改' : '创建刊期'}
        </Button>
      </div>
    </form>
  );
}
