import type {
  CreatePollRequest,
  PollItem,
  PollListResponse,
  PollRequestItem,
  PollRequestListResponse,
} from '@shared/api.interface';
import { request } from './http';

export function listPolls(): Promise<PollListResponse> {
  return request<PollListResponse>({ url: '/api/polls', method: 'GET' });
}

export function getPoll(id: string): Promise<PollItem> {
  return request<PollItem>({ url: `/api/polls/${id}`, method: 'GET' });
}

export function votePoll(id: string, optionIds: string[]): Promise<PollItem> {
  return request<PollItem>({
    url: `/api/polls/${id}/vote`,
    method: 'POST',
    data: { optionIds },
  });
}

export function cancelVote(id: string): Promise<PollItem> {
  return request<PollItem>({ url: `/api/polls/${id}/vote`, method: 'DELETE' });
}

export function submitPollRequest(
  data: CreatePollRequest,
): Promise<PollRequestItem> {
  return request<PollRequestItem>({
    url: '/api/polls/requests',
    method: 'POST',
    data,
  });
}

export function listMyPollRequests(): Promise<PollRequestListResponse> {
  return request<PollRequestListResponse>({
    url: '/api/polls/requests/mine',
    method: 'GET',
  });
}
