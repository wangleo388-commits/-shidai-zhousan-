import type {
  CreatePenNameRequest,
  DeletePenNameRequest,
  PenNameItem,
  PenNameListResponse,
  PublicPenNameListResponse,
  UpdatePenNameRequest,
} from '@shared/api.interface';
import { request } from './http';

export function listPublicPenNames(): Promise<PublicPenNameListResponse> {
  return request<PublicPenNameListResponse>({
    url: '/api/pen-names',
    method: 'GET',
  });
}

export function listMyPenNames(): Promise<PenNameListResponse> {
  return request<PenNameListResponse>({
    url: '/api/pen-names/mine',
    method: 'GET',
  });
}

export function createPenName(body: CreatePenNameRequest): Promise<PenNameItem> {
  return request<PenNameItem>({
    url: '/api/pen-names',
    method: 'POST',
    data: body,
  });
}

export function updatePenName(
  id: string,
  body: UpdatePenNameRequest,
): Promise<PenNameItem> {
  return request<PenNameItem>({
    url: `/api/pen-names/${id}`,
    method: 'PATCH',
    data: body,
  });
}

export function deletePenName(
  id: string,
  body: DeletePenNameRequest,
): Promise<{ id: string }> {
  return request<{ id: string }>({
    url: `/api/pen-names/${id}`,
    method: 'DELETE',
    data: body,
  });
}
