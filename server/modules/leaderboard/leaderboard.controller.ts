import { Controller, Get, Query } from '@nestjs/common';
import type { LeaderboardResponse } from '@shared/api.interface';
import { LeaderboardService } from './leaderboard.service';

@Controller('api/leaderboard')
export class LeaderboardController {
  constructor(private readonly leaderboardService: LeaderboardService) {}

  @Get()
  getLeaderboard(@Query('range') range?: string): Promise<LeaderboardResponse> {
    return this.leaderboardService.getLeaderboard(range);
  }
}
