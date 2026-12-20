import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  PollItem,
  PollListResponse,
  PollRequestItem,
} from '@shared/api.interface';
import { AdminGuard } from '@server/modules/auth/auth.guard';
import {
  CurrentAppUser,
} from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import {
  CreatePollDto,
  ReviewPollRequestDto,
  UpdatePollDto,
} from './polls.dto';
import { PollsService } from './polls.service';

@Controller('api/admin/polls')
@UseGuards(AdminGuard)
export class AdminPollsController {
  constructor(private readonly pollsService: PollsService) {}

  @Get()
  async list(): Promise<PollListResponse> {
    return { items: await this.pollsService.listAll() };
  }

  @Post()
  create(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: CreatePollDto,
  ): Promise<PollItem> {
    return this.pollsService.createPoll(
      dto,
      user.nickname || user.username,
    );
  }

  @Get('requests')
  async requests(): Promise<{ items: PollRequestItem[] }> {
    return { items: await this.pollsService.listRequests() };
  }

  @Post('requests/:id/review')
  async review(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Body() dto: ReviewPollRequestDto,
  ): Promise<{ request: PollRequestItem; pollId: string | null }> {
    return this.pollsService.reviewRequest(
      id,
      dto.approve,
      dto.note ?? '',
      user.nickname || user.username,
    );
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePollDto,
  ): Promise<PollItem> {
    return this.pollsService.updatePoll(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string): Promise<{ id: string }> {
    return this.pollsService.deletePoll(id);
  }
}
