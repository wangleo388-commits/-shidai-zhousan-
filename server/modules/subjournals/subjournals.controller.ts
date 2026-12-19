import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  SubjournalListResponse,
  SubjournalSummary,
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
import { CreateSubjournalDto } from './subjournals.dto';
import { SubjournalsService } from './subjournals.service';

@Controller('api/subjournals')
export class SubjournalsController {
  constructor(private readonly subjournalsService: SubjournalsService) {}

  @Get()
  async list(): Promise<SubjournalListResponse> {
    return { items: await this.subjournalsService.listPublic() };
  }

  @Get('mine')
  @UseGuards(AppAuthGuard)
  async mine(
    @CurrentAppUser() user: AppUserContext,
  ): Promise<SubjournalListResponse> {
    return { items: await this.subjournalsService.listMine(user) };
  }

  @Get(':id')
  @UseGuards(OptionalAppAuthGuard)
  detail(
    @Param('id') id: string,
    @OptionalAppUser() user?: AppUserContext,
  ): Promise<SubjournalSummary> {
    return this.subjournalsService.getPublic(id, user);
  }

  @Post()
  @UseGuards(AppAuthGuard)
  create(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: CreateSubjournalDto,
  ): Promise<SubjournalSummary> {
    return this.subjournalsService.create(user, dto);
  }
}
