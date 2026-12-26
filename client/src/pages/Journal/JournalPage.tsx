import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, FileText, Library } from 'lucide-react';

import { journalApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { formatShortDate } from '@client/src/lib/format';

const JournalPage = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['journal-issues'],
    queryFn: journalApi.listJournalIssues,
  });

  const issues = data?.items ?? [];

  return (
    <div className="editorial-page mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <header className="max-w-3xl">
        <p className="eyebrow flex items-center gap-2">
          <Library className="size-4" />
          Selected Weekly Journal
        </p>
        <h1 className="font-display mt-4 text-4xl font-normal tracking-tight text-black sm:text-6xl">
          时代周三 · 总刊
        </h1>
        <p className="mt-5 text-base leading-8 text-[#5f5f5f]">
          每一期由编辑部从各子刊中挑选作品，汇编为《时代周三》总刊并留存 PDF。
          被收录的文章会盖上转载印章，可在原文页查看对应期号。
        </p>
      </header>

      {isLoading ? (
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-64 rounded-[2rem]" />
          ))}
        </div>
      ) : null}

      {isError ? (
        <div className="mt-12 rounded-[2rem] border border-black/10 bg-white/70 p-10 text-center">
          <p className="font-display text-2xl">总刊暂时加载失败</p>
          <p className="mt-3 text-sm text-[#6F6F6F]">请稍后刷新页面重试。</p>
        </div>
      ) : null}

      {!isLoading && !isError && issues.length === 0 ? (
        <div className="mt-12 rounded-[2rem] border border-dashed border-black/20 bg-white/50 p-12 text-center">
          <BookOpen className="mx-auto size-10 text-black/35" />
          <p className="font-display mt-5 text-2xl">第一期总刊正在汇编中</p>
          <p className="mt-3 text-sm text-[#6F6F6F]">
            管理员发布后，可在这里查看篇目与 PDF。
          </p>
        </div>
      ) : null}

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {issues.map((issue) => (
          <article
            key={issue.id}
            className="journal-issue-card group relative flex flex-col overflow-hidden rounded-[2rem] border border-black/10 bg-white/72 p-7 shadow-[0_24px_70px_-42px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-transform duration-300 hover:-translate-y-1 sm:p-9"
          >
            <div className="flex items-start justify-between gap-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9b1c24]">
                  Issue No.{String(issue.issueNo).padStart(2, '0')}
                </p>
                <h2 className="font-display mt-3 text-3xl leading-tight text-black">
                  {issue.title}
                </h2>
              </div>
              <div className="journal-number-seal shrink-0" aria-hidden="true">
                <span>时代周三</span>
                <strong>{issue.issueNo}</strong>
              </div>
            </div>

            <p className="mt-4 line-clamp-4 min-h-[3.5rem] text-sm leading-7 text-[#666]">
              {issue.description || '本期精选各子刊作品，汇编为完整 PDF 总刊。'}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#777]">
              <span>{formatShortDate(issue.publishedAt)}</span>
              <span aria-hidden="true">·</span>
              <span>{issue.articleCount} 篇入选文章</span>
              {issue.pdfOriginalName ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex max-w-[16rem] items-center gap-1 truncate">
                    <FileText className="size-3.5" />
                    {issue.pdfOriginalName}
                  </span>
                </>
              ) : null}
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild>
                <Link to={`/journal/${issue.id}`}>
                  <BookOpen className="size-4" />
                  查看篇目
                </Link>
              </Button>
              {issue.pdfUrl ? (
                <Button variant="outline" asChild>
                  <a href={issue.pdfUrl} target="_blank" rel="noreferrer">
                    <FileText className="size-4" />
                    打开 PDF
                  </a>
                </Button>
              ) : null}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export default JournalPage;
