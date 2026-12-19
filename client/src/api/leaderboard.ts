import type {
  LeaderboardRange,
  LeaderboardResponse,
} from '@shared/api.interface';
import { request } from './http';

export function getLeaderboard(
  range: LeaderboardRange = 'all',
): Promise<LeaderboardResponse> {
  return request<LeaderboardResponse>({
    url: '/api/leaderboard',
    method: 'GET',
    params: { range },
  });
}
