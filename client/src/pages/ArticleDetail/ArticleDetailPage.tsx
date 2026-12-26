import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Heart,
  Pencil,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CONTENT_STATUS_LABELS,
  type ArticleComment,
  type ArticleDetail,
  type LikeResponse,
} from '@shared/api.interface';
import { articlesApi } from '@client/src/api';
import { ArticleDetailSkeleton } from '@client/src/components/articles/ArticleListSkeleton';
import { ReprintStamp } from '@client/src/components/journal/ReprintStamp';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@client/src/components/ui/alert-dialog';
import { Image } from '@client/src/components/ui/image';
import { Label } from '@client/src/components/ui/label';
import { Markdown } from '@client/src/components/ui/markdown';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatArticleDate, formatDateTime } from '@client/src/lib/format';
import { cn } from '@/lib/utils';

const COMMENT_MAX_LENGTH = 500;

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  const status = (error as { response?: { status?: number } }).response
    ?.status;
  return typeof status === 'number' ? status : undefined;
};

const CommentListSkeleton = () => {
  return (
    <div className="mt-4 border-t border-black/10">
      {Array.from({ length: 3 }).map((_, index) => (
        <div key={index} className="border-b border-black/10 py-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="mt-3 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
};

const ArticleDetailPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, loading: authLoading, logout } = useAuth();
  const [commentContent, setCommentContent] = useState<string>('');
  const [replyTarget, setReplyTarget] = useState<{
    id: string;
    authorName: string;
  } | null>(null);
  const [replyContent, setReplyContent] = useState<string>('');
  const [likePulse, setLikePulse] = useState<number>(0);
  const recordedViewIdRef = useRef<string | null>(null);

  const loginHref = `/login?redirect=${encodeURIComponent(location.pathname)}`;

  const {
    data: article,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['article', id],
    queryFn: () => articlesApi.getArticle(id),
    enabled: Boolean(id),
  });

  const isApproved = article?.status === 'approved';

  const {
    data: commentsData,
    isLoading: commentsLoading,
    isError: commentsError,
    error: commentsQueryError,
    refetch: refetchComments,
  } = useQuery({
    queryKey: ['article-comments', id],
    queryFn: () => articlesApi.listComments(id),
    enabled: Boolean(id) && isApproved,
  });

  useEffect(() => {
    if (!article || article.status !== 'approved') return;
    if (recordedViewIdRef.current === article.id) return;
    recordedViewIdRef.current = article.id;
    const articleId = article.id;
    articlesApi
      .recordArticleView(articleId)
      .then((response) => {
        queryClient.setQueryData<ArticleDetail>(
          ['article', articleId],
          (previous) =>
            previous
              ? { ...previous, viewCount: response.viewCount }
              : previous,
        );
      })
      .catch(() => {
        // 浏览量记录失败不影响阅读
      });
  }, [article, queryClient]);

  const likeMutation = useMutation({
    mutationFn: (liked: boolean): Promise<LikeResponse> =>
      liked ? articlesApi.unlikeArticle(id) : articlesApi.likeArticle(id),
    retry: false,
    onSuccess: (response: LikeResponse) => {
      if (response.liked) setLikePulse((current) => current + 1);
      queryClient.setQueryData<ArticleDetail>(
        ['article', id],
        (previous) =>
          previous
            ? {
                ...previous,
                likedByMe: response.liked,
                likeCount: response.likeCount,
              }
            : previous,
      );
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (mutationError: unknown) => {
      if (getErrorStatus(mutationError) === 401) {
        logout();
        navigate(loginHref);
        return;
      }
      toast.error(getApiErrorMessage(mutationError, '操作失败，请稍后重试'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => articlesApi.deleteArticle(id),
    retry: false,
    onSuccess: () => {
      toast.success('文章已删除');
      queryClient.invalidateQueries({ queryKey: ['articles'] });
      queryClient.invalidateQueries({ queryKey: ['my-articles'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      queryClient.invalidateQueries({ queryKey: ['subjournals'] });
      queryClient.removeQueries({ queryKey: ['article', id] });
      navigate('/articles');
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '删除失败，请稍后重试'));
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: (input: { content: string; parentId: string | null }) =>
      articlesApi.addComment(id, {
        content: input.content,
        parentId: input.parentId ?? undefined,
      }),
    retry: false,
    onSuccess: () => {
      setCommentContent('');
      setReplyContent('');
      setReplyTarget(null);
      toast.success('评论已发布');
      queryClient.invalidateQueries({ queryKey: ['article-comments', id] });
      queryClient.invalidateQueries({ queryKey: ['article', id] });
    },
    onError: (mutationError: unknown) => {
      toast.error(
        getApiErrorMessage(mutationError, '评论发布失败，请稍后重试'),
      );
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) =>
      articlesApi.deleteComment(id, commentId),
    retry: false,
    onSuccess: () => {
      toast.success('评论已删除');
      queryClient.invalidateQueries({ queryKey: ['article-comments', id] });
      queryClient.invalidateQueries({ queryKey: ['article', id] });
    },
    onError: (mutationError: unknown) => {
      toast.error(getApiErrorMessage(mutationError, '删除评论失败，请稍后重试'));
    },
  });

  const comments = useMemo<ArticleComment[]>(() => {
    const list = commentsData?.items ?? [];
    return [...list].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }, [commentsData]);

  const rootComments = useMemo<ArticleComment[]>(
    () => comments.filter((comment) => !comment.parentId),
    [comments],
  );

  const repliesByRoot = useMemo<Map<string, ArticleComment[]>>(() => {
    const map = new Map<string, ArticleComment[]>();
    for (const comment of comments) {
      if (!comment.parentId) continue;
      const list = map.get(comment.parentId);
      if (list) list.push(comment);
      else map.set(comment.parentId, [comment]);
    }
    return map;
  }, [comments]);

  const startReply = (comment: ArticleComment): void => {
    setReplyTarget({ id: comment.id, authorName: comment.authorName });
    setReplyContent('');
  };

  if (isLoading) {
    return <ArticleDetailSkeleton />;
  }

  if (isError || !article) {
    const isNotFound = !id || getErrorStatus(error) === 404;
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 sm:px-8 sm:py-24">
        <p className="eyebrow">
          {isNotFound ? 'Article Not Found' : 'Article Unavailable'}
        </p>
        <h1 className="font-display mt-3 text-3xl font-normal leading-tight tracking-tight text-black sm:text-4xl">
          {isNotFound ? '这篇文章不存在或尚未公开' : '文章暂时读不了'}
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#6F6F6F]">
          {isNotFound
            ? '它可能尚未公开，或者链接有误。'
            : getApiErrorMessage(error, '请稍后重试。')}
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-6">
          <Link
            to="/articles"
            className="inline-flex items-center gap-1.5 text-sm text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
          >
            <ArrowLeft className="size-4" />
            返回文章列表
          </Link>
          {!isNotFound ? (
            <button
              type="button"
              onClick={() => refetch()}
              className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black"
            >
              <RefreshCw className="size-4" />
              重试
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const isOwner = Boolean(user && user.id === article.authorId);
  const approved = article.status === 'approved';
  const authorDisplayName = article.penName || article.authorNickname;
  const commentTotal = commentsData?.total ?? comments.length;

  const handleLike = (): void => {
    if (likeMutation.isPending) return;
    if (!user) {
      navigate(loginHref);
      return;
    }
    likeMutation.mutate(article.likedByMe);
  };

  const handleSubmitComment = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const trimmed = commentContent.trim();
    if (!trimmed || addCommentMutation.isPending) return;
    addCommentMutation.mutate({ content: trimmed, parentId: null });
  };

  const handleSubmitReply = (
    event: FormEvent<HTMLFormElement>,
    parentId: string,
  ): void => {
    event.preventDefault();
    const trimmed = replyContent.trim();
    if (!trimmed || addCommentMutation.isPending) return;
    addCommentMutation.mutate({ content: trimmed, parentId });
  };

  const renderReplyForm = (target: ArticleComment): ReactNode => (
    <form
      onSubmit={(event) => handleSubmitReply(event, target.id)}
      className="mt-3 rounded-lg border border-black/10 p-3"
    >
      <Textarea
        value={replyContent}
        onChange={(event) => setReplyContent(event.target.value)}
        maxLength={COMMENT_MAX_LENGTH}
        rows={3}
        placeholder={`回复 ${target.authorName}…`}
        aria-label={`回复 ${target.authorName}`}
        className="min-h-20 rounded-md border-black/15 bg-transparent text-sm leading-relaxed shadow-none"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="tnum text-xs text-[#6F6F6F]">
          {replyContent.length} / {COMMENT_MAX_LENGTH}
        </span>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setReplyTarget(null);
              setReplyContent('');
            }}
            className="text-xs text-[#6F6F6F] transition-colors hover:text-black"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={!replyContent.trim() || addCommentMutation.isPending}
            className="inline-flex items-center justify-center rounded-full bg-black px-4 py-1.5 text-xs text-white transition-transform hover:scale-[1.03] disabled:pointer-events-none disabled:opacity-40"
          >
            {addCommentMutation.isPending ? '发送中…' : '回复'}
          </button>
        </div>
      </div>
    </form>
  );

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
      <Link
        to="/articles"
        className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] transition-colors hover:text-black"
      >
        <ArrowLeft className="size-4" />
        返回文章
      </Link>

      <article className="mt-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6F6F6F]">
          <Link
            to={`/subjournals/${article.subjournalId}`}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-black"
          >
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full"
              style={{ backgroundColor: article.subjournalColor }}
            />
            {article.subjournalName}
          </Link>
          {article.category ? (
            <>
              <span aria-hidden="true">·</span>
              <span>{article.category}</span>
            </>
          ) : null}
          {!approved ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-black">
                {CONTENT_STATUS_LABELS[article.status]}
              </span>
            </>
          ) : null}
        </div>

        <h1 className="font-display mt-4 text-4xl font-normal leading-tight tracking-tight text-black sm:text-5xl">
          {article.title}
        </h1>

        {article.reprints?.length ? (
          <div className="mt-5 flex flex-wrap gap-3">
            {article.reprints.map((stamp) => (
              <Link
                key={stamp.issueId}
                to={`/journal/${stamp.issueId}`}
                className="transition-transform hover:-rotate-1 hover:scale-[1.02]"
              >
                <ReprintStamp
                  stamps={[stamp]}
                  size="lg"
                />
              </Link>
            ))}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6F6F6F]">
          <Link
            to={`/users/${article.authorId}`}
            className="text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
          >
            {authorDisplayName}
          </Link>
          <span aria-hidden="true">·</span>
          <span className="tnum">{formatArticleDate(article.publishedAt)}</span>
          <span aria-hidden="true">·</span>
          <span className="tnum">
            {article.readingMinutes} 分钟阅读
            <span className="en-label-inline ml-1 hidden sm:inline">
              Min read
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tnum">
            {article.viewCount} 浏览
            <span className="en-label-inline ml-1 hidden sm:inline">Views</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tnum">
            {article.likeCount} 赞
            <span className="en-label-inline ml-1 hidden sm:inline">Likes</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tnum">
            {article.commentCount} 评论
            <span className="en-label-inline ml-1 hidden sm:inline">
              Comments
            </span>
          </span>
        </div>

        {article.coverUrl ? (
          <Image
            src={article.coverUrl}
            alt={article.title}
            className="mt-8 aspect-[16/9] w-full rounded-lg border border-black/10 object-cover"
          />
        ) : null}

        {!approved ? (
          <div className="mt-8 border-y border-black/10 py-4 text-sm text-black">
            {article.status === 'pending' ? (
              <p>文章正在等待管理员审核，通过后才会公开。</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="break-words">
                  已被驳回：{article.rejectReason || '未填写驳回原因'}
                </p>
                {isOwner ? (
                  <Link
                    to={`/write/${article.id}`}
                    className="inline-flex shrink-0 items-center gap-1.5 text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
                  >
                    <Pencil className="size-4" />
                    编辑并重新提交
                  </Link>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-10 max-w-[720px]">
          <Markdown className="article-prose max-w-none">
            {article.content}
          </Markdown>
        </div>
      </article>

      {approved ? (
        <>
          <section className="mt-10 max-w-[720px] border-t border-black/10 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleLike}
                disabled={likeMutation.isPending}
                aria-pressed={article.likedByMe}
                className="inline-flex items-center gap-2 rounded-full border border-black/15 px-5 py-2.5 text-sm text-black transition-[color,background-color,border-color,transform] duration-200 hover:bg-black/5 active:scale-95 disabled:pointer-events-none disabled:opacity-50"
              >
                <Heart
                  key={likePulse}
                  className={cn(
                    'size-4',
                    likePulse > 0 && article.likedByMe && 'heart-pop',
                  )}
                  fill={article.likedByMe ? 'currentColor' : 'none'}
                />
                <span>
                  {article.likedByMe ? '已赞' : '赞'}
                  <span className="en-label ml-1 hidden sm:inline">
                    {article.likedByMe ? 'Liked' : 'Like'}
                  </span>{' '}
                  <span className="tnum">{article.likeCount}</span>
                </span>
              </button>

              {isOwner ? (
                <div className="flex items-center gap-5">
                  <Link
                    to={`/write/${article.id}`}
                    className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] transition-colors hover:text-black"
                  >
                    <Pencil className="size-4" />
                    编辑
                  </Link>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <button
                        type="button"
                        disabled={deleteMutation.isPending}
                        className="inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] transition-colors hover:text-black disabled:pointer-events-none disabled:opacity-50"
                      >
                        <Trash2 className="size-4" />
                        {deleteMutation.isPending ? '删除中…' : '删除'}
                      </button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="rounded-lg border-black/10 bg-white shadow-none">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="font-display text-2xl font-normal">
                          删除《{article.title}》？
                        </AlertDialogTitle>
                        <AlertDialogDescription className="text-sm text-[#6F6F6F]">
                          删除后文章将无法恢复，其他同学也看不到它了。
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="rounded-full">
                          取消
                        </AlertDialogCancel>
                        <AlertDialogAction
                          disabled={deleteMutation.isPending}
                          className="rounded-full bg-black text-white"
                          onClick={() => deleteMutation.mutate()}
                        >
                          确认删除
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              ) : null}
            </div>
          </section>

          <section className="mt-14 max-w-[720px]" aria-label="评论区">
            <div className="flex items-baseline gap-3">
              <h2 className="font-display text-2xl text-black sm:text-3xl">
                评论
              </h2>
              <span className="en-label">Comments</span>
              <span className="tnum text-sm text-[#6F6F6F]">
                {commentTotal}
              </span>
            </div>

            {commentsLoading ? (
              <CommentListSkeleton />
            ) : commentsError ? (
              <div className="mt-4 border-t border-black/10 py-8">
                <p className="text-sm text-black">
                  {getApiErrorMessage(
                    commentsQueryError,
                    '评论加载失败，请稍后重试',
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => refetchComments()}
                  className="mt-3 inline-flex items-center gap-1.5 text-sm text-[#6F6F6F] underline decoration-1 underline-offset-4 transition-colors hover:text-black"
                >
                  <RefreshCw className="size-4" />
                  重试
                </button>
              </div>
            ) : comments.length === 0 ? (
              <p className="mt-4 border-t border-black/10 py-8 text-sm text-[#6F6F6F]">
                还没有评论，来说第一句。
                <span className="en-label ml-2 hidden sm:inline">
                  No comments yet
                </span>
              </p>
            ) : (
              <div className="mt-4 border-t border-black/10">
                {rootComments.map((comment) => {
                  const canDelete = Boolean(
                    user &&
                      (comment.userId === user.id || user.role === 'admin'),
                  );
                  const isDeleting =
                    deleteCommentMutation.isPending &&
                    deleteCommentMutation.variables === comment.id;
                  const replies = repliesByRoot.get(comment.id) ?? [];
                  return (
                    <div
                      key={comment.id}
                      className="border-b border-black/10 py-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="text-sm text-black">
                              {comment.authorName}
                            </span>
                            <span className="tnum text-xs text-[#6F6F6F]">
                              {formatDateTime(comment.createdAt)}
                            </span>
                          </div>
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-black">
                            {comment.content}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          {user ? (
                            <button
                              type="button"
                              onClick={() => startReply(comment)}
                              className="text-xs text-[#6F6F6F] transition-colors hover:text-black"
                            >
                              回复
                            </button>
                          ) : null}
                          {canDelete ? (
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() =>
                                deleteCommentMutation.mutate(comment.id)
                              }
                              className="text-xs text-[#6F6F6F] transition-colors hover:text-black disabled:pointer-events-none disabled:opacity-50"
                            >
                              {isDeleting ? '删除中…' : '删除'}
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {replyTarget?.id === comment.id
                        ? renderReplyForm(comment)
                        : null}

                      {replies.length > 0 ? (
                        <div className="mt-3 space-y-3 border-l border-black/10 pl-4">
                          {replies.map((reply) => {
                            const canDeleteReply = Boolean(
                              user &&
                                (reply.userId === user.id ||
                                  user.role === 'admin'),
                            );
                            const isDeletingReply =
                              deleteCommentMutation.isPending &&
                              deleteCommentMutation.variables === reply.id;
                            return (
                              <div key={reply.id}>
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                      <span className="text-sm text-black">
                                        {reply.authorName}
                                      </span>
                                      <span className="tnum text-xs text-[#6F6F6F]">
                                        {formatDateTime(reply.createdAt)}
                                      </span>
                                    </div>
                                    <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-black">
                                      {reply.content}
                                    </p>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-3">
                                    {user ? (
                                      <button
                                        type="button"
                                        onClick={() => startReply(reply)}
                                        className="text-xs text-[#6F6F6F] transition-colors hover:text-black"
                                      >
                                        回复
                                      </button>
                                    ) : null}
                                    {canDeleteReply ? (
                                      <button
                                        type="button"
                                        disabled={isDeletingReply}
                                        onClick={() =>
                                          deleteCommentMutation.mutate(
                                            reply.id,
                                          )
                                        }
                                        className="text-xs text-[#6F6F6F] transition-colors hover:text-black disabled:pointer-events-none disabled:opacity-50"
                                      >
                                        {isDeletingReply ? '删除中…' : '删除'}
                                      </button>
                                    ) : null}
                                  </div>
                                </div>
                                {replyTarget?.id === reply.id
                                  ? renderReplyForm(reply)
                                  : null}
                              </div>
                            );
                          })}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}

            {authLoading ? (
              <div className="mt-8">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="mt-3 h-28 w-full" />
              </div>
            ) : user ? (
              <form onSubmit={handleSubmitComment} className="mt-8">
                <Label htmlFor="comment-input" className="text-sm text-black">
                  写下评论
                  <span className="en-label ml-2 hidden sm:inline">
                    Write a comment
                  </span>
                </Label>
                <Textarea
                  id="comment-input"
                  value={commentContent}
                  onChange={(event) => setCommentContent(event.target.value)}
                  maxLength={COMMENT_MAX_LENGTH}
                  rows={4}
                  placeholder="写下你的想法…"
                  className="mt-3 min-h-28 rounded-lg border-black/15 bg-transparent text-sm leading-relaxed shadow-none"
                />
                <div className="mt-3 flex items-center justify-between gap-4">
                  <span className="tnum text-xs text-[#6F6F6F]">
                    {commentContent.length} / {COMMENT_MAX_LENGTH}
                  </span>
                  <button
                    type="submit"
                    disabled={
                      !commentContent.trim() || addCommentMutation.isPending
                    }
                    className="inline-flex items-center justify-center rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03] disabled:pointer-events-none disabled:opacity-40"
                  >
                    {addCommentMutation.isPending ? '发布中…' : '发布评论'}
                    <span className="en-label ml-2 hidden sm:inline">Post</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-8">
                <Link
                  to={loginHref}
                  className="text-sm text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
                >
                  登录后参与评论
                  <span className="en-label ml-2 hidden sm:inline">
                    Sign in to comment
                  </span>
                </Link>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
};

export default ArticleDetailPage;
