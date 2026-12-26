import type {
  JournalArticleOptionResponse,
  JournalIssueDetail,
  JournalIssueListResponse,
  JournalPdfUploadResult,
  SaveJournalIssueRequest,
} from '@shared/api.interface';
import { request } from './http';

export function listJournalIssues(): Promise<JournalIssueListResponse> {
  return request<JournalIssueListResponse>({
    url: '/api/journal-issues',
    method: 'GET',
  });
}

export function getJournalIssue(id: string): Promise<JournalIssueDetail> {
  return request<JournalIssueDetail>({
    url: `/api/journal-issues/${id}`,
    method: 'GET',
  });
}

export function adminListJournalIssues(): Promise<JournalIssueListResponse> {
  return request<JournalIssueListResponse>({
    url: '/api/admin/journal-issues',
    method: 'GET',
  });
}

export function adminGetJournalIssue(id: string): Promise<JournalIssueDetail> {
  return request<JournalIssueDetail>({
    url: `/api/admin/journal-issues/${id}`,
    method: 'GET',
  });
}

export function listJournalArticleOptions(
  search = '',
): Promise<JournalArticleOptionResponse> {
  return request<JournalArticleOptionResponse>({
    url: '/api/admin/journal-issues/article-options',
    method: 'GET',
    params: { search },
  });
}

export function createJournalIssue(
  body: SaveJournalIssueRequest,
): Promise<JournalIssueDetail> {
  return request<JournalIssueDetail>({
    url: '/api/admin/journal-issues',
    method: 'POST',
    data: body,
  });
}

export function updateJournalIssue(
  id: string,
  body: SaveJournalIssueRequest,
): Promise<JournalIssueDetail> {
  return request<JournalIssueDetail>({
    url: `/api/admin/journal-issues/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function deleteJournalIssue(id: string): Promise<{ ok: true }> {
  return request<{ ok: true }>({
    url: `/api/admin/journal-issues/${id}`,
    method: 'DELETE',
  });
}

export async function uploadJournalPdf(file: File): Promise<JournalPdfUploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  return request<JournalPdfUploadResult>({
    url: '/api/admin/journal-issues/pdf',
    method: 'POST',
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
}
