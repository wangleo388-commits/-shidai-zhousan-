import { Link } from 'react-router-dom';
import {
  CONTENT_STATUS_LABELS,
  type ArticleSummary,
} from '@shared/api.interface';
import { formatShortDate } from '@client/src/lib/format';
import { Reveal } from '@client/src/components/Reveal';
import { ReprintStamp } from '@client/src/components/journal/ReprintStamp';
import { cn } from '@/lib/utils';

interface ArticleRowProps {
  article: ArticleSummary;
  index?: number;
  showSubjournal?: boolean;
  showStatus?: boolean;
  className?: string;
}

export const ArticleRow = ({
  article,
  index,
  showSubjournal = true,
  showStatus = false,
  className,
}: ArticleRowProps) => {
  const isPublic = article.status === 'approved';
  const delay = index !== undefined ? Math.min(index, 8) * 55 : 0;
  return (
    <Reveal delay={delay}>
      <Link
        to={`/articles/${article.id}`}
        className={cn(
          'group lift-card -mx-3 block rounded-xl border-b border-black/10 px-3 py-7 hover:bg-black/[0.022] sm:-mx-4 sm:px-4',
          className,
        )}
      >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
        {index !== undefined ? (
          <span className="tnum">{String(index + 1).padStart(2, '0')}</span>
        ) : null}
        {showSubjournal ? (
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: article.subjournalColor ?? '#000000' }}
            />
            {article.subjournalName}
          </span>
        ) : null}
        {article.category ? <span>{article.category}</span> : null}
        {showStatus && !isPublic ? (
          <span className="font-medium text-black">
            {CONTENT_STATUS_LABELS[article.status]}
          </span>
        ) : null}
      </div>

      <h3 className="font-display mt-3 text-2xl font-normal leading-tight tracking-tight text-black transition-opacity group-hover:opacity-70 sm:text-3xl">
        {article.title}
      </h3>
      <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed text-[#6F6F6F]">
        {article.excerpt}
      </p>

      {article.reprints?.length ? (
        <div className="mt-3">
          <ReprintStamp stamps={article.reprints} />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6F6F6F]">
        <span>{article.penName || article.authorNickname}</span>
        <span aria-hidden="true">·</span>
        <span className="tnum">{formatShortDate(article.publishedAt)}</span>
        <span aria-hidden="true">·</span>
        <span>
          {article.readingMinutes} 分钟阅读
          <span className="en-label-inline ml-1 hidden sm:inline">Min read</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {article.viewCount} 浏览
          <span className="en-label-inline ml-1 hidden sm:inline">Views</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {article.likeCount} 赞
          <span className="en-label-inline ml-1 hidden sm:inline">Likes</span>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {article.commentCount} 评论
          <span className="en-label-inline ml-1 hidden sm:inline">Comments</span>
        </span>
      </div>
    </Link>
    </Reveal>
  );
};
