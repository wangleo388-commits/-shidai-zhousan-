import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import type {
  ActivityAwardItem,
  ActivityItem,
  ActivityListResponse,
  AdminSettingsResponse,
  AnnouncementItem,
  AnnouncementListResponse,
  BackgroundImageItem,
  BackgroundImageListResponse,
  EntryNotice,
  InviteCodeItem,
  InviteCodeListResponse,
  ResetBackgroundImagesResponse,
} from '@shared/api.interface';
import { AdminGuard } from '@server/modules/auth/auth.guard';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { CurrentAppUser } from '@server/modules/auth/current-app-user.decorator';
import {
  AwardActivityDto,
  CreateActivityDto,
  CreateAnnouncementDto,
  CreateBackgroundImageDto,
  CreateInviteCodeDto,
  ReorderBackgroundImagesDto,
  UpdateActivityDto,
  UpdateAnnouncementDto,
  UpdateBackgroundImageDto,
  UpdateEntryNoticeDto,
  UpdateInviteCodeDto,
  UpdateSettingsDto,
} from './admin.dto';
import { AdminSiteService } from './admin-site.service';

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminSiteController {
  constructor(private readonly adminSiteService: AdminSiteService) {}

  @Get('invite-codes')
  async listInviteCodes(): Promise<InviteCodeListResponse> {
    return { items: await this.adminSiteService.listInviteCodes() };
  }

  @Post('invite-codes')
  createInviteCode(@Body() dto: CreateInviteCodeDto): Promise<InviteCodeItem> {
    return this.adminSiteService.createInviteCode(dto);
  }

  @Patch('invite-codes/:id')
  updateInviteCode(
    @Param('id') id: string,
    @Body() dto: UpdateInviteCodeDto,
  ): Promise<InviteCodeItem> {
    return this.adminSiteService.updateInviteCode(id, dto);
  }

  @Get('announcements')
  async listAnnouncements(): Promise<AnnouncementListResponse> {
    return { items: await this.adminSiteService.listAnnouncements() };
  }

  @Post('announcements')
  createAnnouncement(
    @Body() dto: CreateAnnouncementDto,
  ): Promise<AnnouncementItem> {
    return this.adminSiteService.createAnnouncement(dto);
  }

  @Patch('announcements/:id')
  updateAnnouncement(
    @Param('id') id: string,
    @Body() dto: UpdateAnnouncementDto,
  ): Promise<AnnouncementItem> {
    return this.adminSiteService.updateAnnouncement(id, dto);
  }

  @Delete('announcements/:id')
  deleteAnnouncement(@Param('id') id: string): Promise<{ id: string }> {
    return this.adminSiteService.deleteAnnouncement(id);
  }

  @Get('activities')
  async listActivities(): Promise<ActivityListResponse> {
    return { items: await this.adminSiteService.listActivities() };
  }

  @Post('activities')
  createActivity(@Body() dto: CreateActivityDto): Promise<ActivityItem> {
    return this.adminSiteService.createActivity(dto);
  }

  @Patch('activities/:id')
  updateActivity(
    @Param('id') id: string,
    @Body() dto: UpdateActivityDto,
  ): Promise<ActivityItem> {
    return this.adminSiteService.updateActivity(id, dto);
  }

  @Delete('activities/:id')
  deleteActivity(@Param('id') id: string): Promise<{ id: string }> {
    return this.adminSiteService.deleteActivity(id);
  }

  @Post('activities/:id/awards')
  awardActivity(
    @Param('id') id: string,
    @Body() dto: AwardActivityDto,
  ): Promise<ActivityAwardItem> {
    return this.adminSiteService.awardActivity(id, dto);
  }

  @Delete('activity-awards/:id')
  deleteAward(@Param('id') id: string): Promise<{ id: string }> {
    return this.adminSiteService.deleteAward(id);
  }

  @Get('settings')
  getSettings(): Promise<AdminSettingsResponse> {
    return this.adminSiteService.getSettings();
  }

  @Put('settings')
  updateSettings(
    @Body() dto: UpdateSettingsDto,
  ): Promise<AdminSettingsResponse> {
    return this.adminSiteService.updateSettings(dto);
  }

  @Put('entry-notice')
  updateEntryNotice(
    @Body() dto: UpdateEntryNoticeDto,
    @CurrentAppUser() user: AppUserContext,
  ): Promise<EntryNotice> {
    return this.adminSiteService.updateEntryNotice(dto, {
      id: user.id,
      nickname: user.nickname,
      role: user.role,
    });
  }

  @Get('background-images')
  async listBackgroundImages(): Promise<BackgroundImageListResponse> {
    return { items: await this.adminSiteService.listBackgroundImages() };
  }

  @Post('background-images')
  createBackgroundImage(
    @Body() dto: CreateBackgroundImageDto,
  ): Promise<BackgroundImageItem> {
    return this.adminSiteService.createBackgroundImage(dto);
  }

  @Post('background-images/reset')
  resetBackgroundImages(): Promise<ResetBackgroundImagesResponse> {
    return this.adminSiteService.resetBackgroundImages();
  }

  @Put('background-images/reorder')
  async reorderBackgroundImages(
    @Body() dto: ReorderBackgroundImagesDto,
  ): Promise<BackgroundImageListResponse> {
    return { items: await this.adminSiteService.reorderBackgroundImages(dto) };
  }

  @Patch('background-images/:id')
  updateBackgroundImage(
    @Param('id') id: string,
    @Body() dto: UpdateBackgroundImageDto,
  ): Promise<BackgroundImageItem> {
    return this.adminSiteService.updateBackgroundImage(id, dto);
  }

  @Delete('background-images/:id')
  deleteBackgroundImage(@Param('id') id: string): Promise<BackgroundImageItem> {
    return this.adminSiteService.deleteBackgroundImage(id);
  }
}
