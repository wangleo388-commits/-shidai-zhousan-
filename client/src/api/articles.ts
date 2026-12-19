import type {
  ArticleComment,
  ArticleDetail,
  ArticleListQuery,
  ArticleListResponse,
  CommentListResponse,
  CreateArticleRequest,
  CreateCommentRequest,
  DeleteArticleResponse,
  DeleteCommentResponse,
  LikeResponse,
  UpdateArticleRequest,
  ViewResponse,
} from '@shared/api.interface';
import { request } from './http';

export function listArticles(
  params: ArticleListQuery = {},
): Promise<ArticleListResponse> {
  return request<ArticleListResponse>({
    url: '/api/articles',
    method: 'GET',
    params,
  });
}

export function listMyArticles(
  params: { page?: number; pageSize?: number } = {},
): Promise<ArticleListResponse> {
  return request<ArticleListResponse>({
    url: '/api/articles/mine',
    method: 'GET',
    params,
  });
}

export function getArticle(id: string): Promise<ArticleDetail> {
  return request<ArticleDetail>({ url: `/api/articles/${id}`, method: 'GET' });
}

export function createArticle(
  body: CreateArticleRequest,
): Promise<ArticleDetail> {
  return request<ArticleDetail>({
    url: '/api/articles',
    method: 'POST',
    data: body,
  });
}

export function updateArticle(
  id: string,
  body: UpdateArticleRequest,
): Promise<ArticleDetail> {
  return request<ArticleDetail>({
    url: `/api/articles/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function deleteArticle(id: string): Promise<DeleteArticleResponse> {
  return request<DeleteArticleResponse>({
    url: `/api/articles/${id}`,
    method: 'DELETE',
  });
}

export function recordArticleView(id: string): Promise<ViewResponse> {
  return request<ViewResponse>({
    url: `/api/articles/${id}/view`,
    method: 'POST',
  });
}

export function likeArticle(id: string): Promise<LikeResponse> {
  return request<LikeResponse>({
    url: `/api/articles/${id}/likes`,
    method: 'POST',
  });
}

export function unlikeArticle(id: string): Promise<LikeResponse> {
  return request<LikeResponse>({
    url: `/api/articles/${id}/likes`,
    method: 'DELETE',
  });
}

export function listComments(id: string): Promise<CommentListResponse> {
  return request<CommentListResponse>({
    url: `/api/articles/${id}/comments`,
    method: 'GET',
  });
}

export function addComment(
  id: string,
  body: CreateCommentRequest,
): Promise<ArticleComment> {
  return request<ArticleComment>({
    url: `/api/articles/${id}/comments`,
    method: 'POST',
    data: body,
  });
}

export function deleteComment(
  id: string,
  commentId: string,
): Promise<DeleteCommentResponse> {
  return request<DeleteCommentResponse>({
    url: `/api/articles/${id}/comments/${commentId}`,
    method: 'DELETE',
  });
}
