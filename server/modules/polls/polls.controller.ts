import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  PollItem,
  PollListResponse,
  PollRequestItem,
  PollRequestListResponse,
} from '@shared/api.interface';
import {
  AppAuthGuard,
  OptionalAppAuthGuard,
} from '@server/modules/auth/auth.guard';
import {
  CurrentAppUser,
  OptionalAppUser,
} from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { SubmitPollRequestDto, VotePollDto } from './polls.dto';
import { PollsService } from './polls.service';

@Controller('api/polls')
export class PollsController {
  constructor(private readonly pollsService: PollsService) {}

  @Get()
  @UseGuards(OptionalAppAuthGuard)
  async list(@OptionalAppUser() user?: AppUserContext): Promise<PollListResponse> {
    return { items: await this.pollsService.listPublic(user?.id) };
  }

  @Get('requests/mine')
  @UseGuards(AppAuthGuard)
  async myRequests(
    @CurrentAppUser() user: AppUserContext,
  ): Promise<PollRequestListResponse> {
    return { items: await this.pollsService.listMyRequests(user.id) };
  }

  @Post('requests')
  @UseGuards(AppAuthGuard)
  submitRequest(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: SubmitPollRequestDto,
  ): Promise<PollRequestItem> {
    return this.pollsService.submitRequest(user, dto);
  }

  @Get(':id')
  @UseGuards(OptionalAppAuthGuard)
  detail(
    @Param('id') id: string,
    @OptionalAppUser() user?: AppUserContext,
  ): Promise<PollItem> {
    return this.pollsService.getOne(id, user?.id);
  }

  @Post(':id/vote')
  @UseGuards(AppAuthGuard)
  vote(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Body() dto: VotePollDto,
  ): Promise<PollItem> {
    return this.pollsService.vote(user, id, dto.optionIds);
  }

  @Delete(':id/vote')
  @UseGuards(AppAuthGuard)
  cancelVote(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
  ): Promise<PollItem> {
    return this.pollsService.cancelVote(user, id);
  }
}
