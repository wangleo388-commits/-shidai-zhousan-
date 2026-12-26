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
  ActivityListResponse,
  ActivitySignupListResponse,
  CreateActivitySignupRequest,
  MyActivitySignup,
} from '@shared/api.interface';
import {
  AppAuthGuard,
  AdminGuard,
  OptionalAppAuthGuard,
} from '@server/modules/auth/auth.guard';
import {
  CurrentAppUser,
  OptionalAppUser,
} from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { ActivitiesService } from './activities.service';
import { CreateActivitySignupDto } from './activities.dto';

@Controller('api/activities')
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get()
  @UseGuards(OptionalAppAuthGuard)
  async list(
    @OptionalAppUser() user?: AppUserContext,
  ): Promise<ActivityListResponse> {
    return { items: await this.activitiesService.listPublic(user?.id) };
  }

  @Post(':id/signups')
  @UseGuards(AppAuthGuard)
  signup(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Body() dto: CreateActivitySignupDto,
  ): Promise<MyActivitySignup> {
    const body: CreateActivitySignupRequest = {
      applyRole: dto.applyRole,
      note: dto.note,
    };
    return this.activitiesService.signup(user.id, id, body);
  }

  @Delete(':id/signups/mine')
  @UseGuards(AppAuthGuard)
  cancel(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.activitiesService.cancelSignup(user.id, id);
  }
}

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminActivitySignupController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get('activities/:id/signups')
  async list(@Param('id') id: string): Promise<ActivitySignupListResponse> {
    return { items: await this.activitiesService.listSignups(id) };
  }

  @Delete('activity-signups/:signupId')
  async remove(
    @Param('signupId') signupId: string,
  ): Promise<{ ok: true }> {
    return this.activitiesService.removeSignup(signupId);
  }
}
