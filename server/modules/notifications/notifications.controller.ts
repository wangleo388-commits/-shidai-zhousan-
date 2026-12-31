import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  AdminNotificationRecipient,
  AdminRecentPushListResponse,
  AdminSendNotificationResponse,
  NotificationListResponse,
  UnreadNotificationCountResponse,
} from '@shared/api.interface';
import {
  AdminGuard,
  AppAuthGuard,
} from '@server/modules/auth/auth.guard';
import { CurrentAppUser } from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import {
  AdminSendNotificationDto,
  MarkNotificationsReadDto,
  NotificationListQueryDto,
} from './notifications.dto';
import { NotificationsService } from './notifications.service';

@Controller('api/notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @UseGuards(AppAuthGuard)
  list(
    @CurrentAppUser() user: AppUserContext,
    @Query() query: NotificationListQueryDto,
  ): Promise<NotificationListResponse> {
    return this.notifications.list(user.id, query);
  }

  @Get('unread-count')
  @UseGuards(AppAuthGuard)
  unreadCount(
    @CurrentAppUser() user: AppUserContext,
  ): Promise<UnreadNotificationCountResponse> {
    return this.notifications.unreadCount(user.id);
  }

  @Post('read')
  @UseGuards(AppAuthGuard)
  markRead(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: MarkNotificationsReadDto,
  ): Promise<{ updated: number }> {
    return this.notifications.markRead(user.id, dto.ids);
  }

  @Post('read-all')
  @UseGuards(AppAuthGuard)
  markAllRead(
    @CurrentAppUser() user: AppUserContext,
  ): Promise<{ updated: number }> {
    return this.notifications.markAllRead(user.id);
  }
}

@Controller('api/admin/notifications')
@UseGuards(AdminGuard)
export class AdminNotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('recipients')
  recipients(
    @Query('search') search?: string,
  ): Promise<{ items: AdminNotificationRecipient[] }> {
    return this.notifications.adminRecipients(search);
  }

  @Get('recent')
  recent(): Promise<AdminRecentPushListResponse> {
    return this.notifications.adminRecentPushes();
  }

  @Post('send')
  send(
    @Body() dto: AdminSendNotificationDto,
  ): Promise<AdminSendNotificationResponse> {
    return this.notifications.adminSend(dto);
  }
}
