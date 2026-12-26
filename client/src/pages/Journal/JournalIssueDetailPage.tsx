import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Download,
  FileText,
  Library,
  ExternalLink,
} from 'lucide-react';

import { journalApi } from '@client/src/api';
import { Button } from '@client/src/components/ui/button';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { ReprintStamp } from '@client/src/components/journal/ReprintStamp';
import { formatShortDate } from '@client/src/lib/format';

const JournalIssueDetailPage = () => {
  const { id = '' } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['journal-issue', id],
    queryFn: () => journalApi.getJournalIssue(id),
    enabled: Boolean(id),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-5 py-12 sm:px-8">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-[70vh] rounded-[2rem]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 text-center">
        <Library className="mx-auto size-10 text-black/35" />
        <h1 className="font-display mt-5 text-4xl">找不到这期总刊</h1>
        <p className="mt-4 text-sm text-[#6F6F6F]">
          它可能尚未发布，或者链接已经失效。
        </p>
        <Button asChild className="mt-8">
          <Link to="/journal">返回总刊列表</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="editorial-page mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <Link
        to="/journal"
        className="inline-flex items-center gap-2 text-sm text-[#666] transition-colors hover:text-black"
      >
        <ArrowLeft className="size-4" />
        返回总刊
      </Link>

      <header className="mt-7 flex flex-col gap-6 border-b border-black/10 pb-9 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#9b1c24]">
            《时代周三》Issue No.{String(data.issueNo).padStart(2, '0')}
          </p>
          <h1 className="font-display mt-3 text-4xl leading-tight text-black sm:text-5xl">
            {data.title}
          </h1>
          <p className="mt-4 text-sm text-[#777]">
            {formatShortDate(data.publishedAt)} · {data.articles.length} 篇入选文章
          </p>
          {data.description ? (
            <p className="mt-5 whitespace-pre-wrap text-sm leading-7 text-[#555]">
              {data.description}
            </p>
          ) : null}
        </div>

        {data.pdfUrl ? (
          <div className="flex shrink-0 flex-wrap gap-3">
            <Button asChild>
              <a href={data.pdfUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" />
                新窗口阅读
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href={data.pdfUrl} download={data.pdfOriginalName || undefined}>
                <Download className="size-4" />
                下载 PDF
              </a>
            </Button>
          </div>
        ) : null}
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section aria-label="本期目录">
          <h2 className="font-display text-2xl text-black">本期目录</h2>
          <div className="mt-5 divide-y divide-black/10 rounded-[1.75rem] border border-black/10 bg-white/68 backdrop-blur-xl">
            {data.articles.map((article, index) => (
              <Link
                key={article.id}
                to={`/articles/${article.id}`}
                className="group block px-5 py-5 transition-colors hover:bg-white/85 sm:px-7"
              >
                <div className="flex items-start gap-4">
                  <span className="tnum font-display mt-1 text-lg text-[#9b1c24]/70">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#777]">
                      <span
                        className="inline-block size-2 rounded-full"
                        style={{ backgroundColor: article.subjournalColor }}
                      />
                      {article.subjournalName}
                      <span aria-hidden="true">·</span>
                      <span>{article.penName || article.authorNickname}</span>
                    </div>
                    <h3 className="font-display mt-2 text-xl leading-snug text-black transition-opacity group-hover:opacity-70">
                      {article.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#666]">
                      {article.excerpt}
                    </p>
                    <div className="mt-3">
                      <ReprintStamp
                        stamps={[
                          {
                            issueId: data.id,
                            issueNo: data.issueNo,
                            title: data.title,
                          },
                        ]}
                      />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section aria-label="总刊 PDF" className="min-w-0">
          <div className="journal-pdf-frame overflow-hidden rounded-[1.75rem] border border-black/10 bg-[#f4efe6] shadow-[0_30px_80px_-50px_rgba(0,0,0,0.6)]">
            {data.pdfUrl ? (
              <>
                <div className="flex items-center gap-2 border-b border-black/10 bg-white/75 px-5 py-3 text-xs text-[#666]">
                  <FileText className="size-4 text-[#9b1c24]" />
                  <span className="truncate">
                    {data.pdfOriginalName || `时代周三第${data.issueNo}期.pdf`}
                  </span>
                </div>
                <iframe
                  title={`时代周三第${data.issueNo}期 PDF`}
                  src={data.pdfUrl}
                  className="h-[72vh] w-full bg-white"
                />
              </>
            ) : (
              <div className="flex h-[40vh] flex-col items-center justify-center px-8 text-center">
                <FileText className="size-10 text-black/30" />
                <p className="font-display mt-4 text-2xl">PDF 尚未上传</p>
                <p className="mt-2 text-sm text-[#777]">
                  管理员补充 PDF 后，可在此直接翻阅。
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default JournalIssueDetailPage;
