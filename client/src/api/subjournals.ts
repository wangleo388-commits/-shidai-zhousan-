import type {
  CreateSubjournalRequest,
  SubjournalListResponse,
  SubjournalSummary,
} from '@shared/api.interface';
import { request } from './http';

export function listSubjournals(): Promise<SubjournalListResponse> {
  return request<SubjournalListResponse>({
    url: '/api/subjournals',
    method: 'GET',
  });
}

export function listMySubjournals(): Promise<SubjournalListResponse> {
  return request<SubjournalListResponse>({
    url: '/api/subjournals/mine',
    method: 'GET',
  });
}

export function getSubjournal(id: string): Promise<SubjournalSummary> {
  return request<SubjournalSummary>({
    url: `/api/subjournals/${id}`,
    method: 'GET',
  });
}

export function createSubjournal(
  body: CreateSubjournalRequest,
): Promise<SubjournalSummary> {
  return request<SubjournalSummary>({
    url: '/api/subjournals',
    method: 'POST',
    data: body,
  });
}
