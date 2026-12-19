import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  AdminOverviewResponse,
  AdminPenNameListResponse,
  AdminUserListResponse,
  LoginRecordListResponse,
  UserStatus,
} from '@shared/api.interface';
import { AdminGuard } from '@server/modules/auth/auth.guard';
import {
  AdminListQueryDto,
  AdminUserQueryDto,
  ResetPasswordDto,
  UpdateUserStatusDto,
} from './admin.dto';
import { AdminService } from './admin.service';

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  overview(): Promise<AdminOverviewResponse> {
    return this.adminService.getOverview();
  }

  @Get('users')
  listUsers(@Query() query: AdminUserQueryDto): Promise<AdminUserListResponse> {
    return this.adminService.listUsers(query);
  }

  @Patch('users/:id/status')
  updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
  ): Promise<{ id: string; status: UserStatus }> {
    return this.adminService.updateUserStatus(id, dto.status);
  }

  @Post('users/:id/reset-password')
  resetPassword(
    @Param('id') id: string,
    @Body() dto: ResetPasswordDto,
  ): Promise<{ id: string; ok: boolean }> {
    return this.adminService.resetPassword(id, dto.newPassword);
  }

  @Get('users/:id/login-records')
  listLoginRecords(
    @Param('id') id: string,
    @Query() query: AdminListQueryDto,
  ): Promise<LoginRecordListResponse> {
    return this.adminService.listLoginRecords(id, query);
  }

  @Get('pen-names')
  async listPenNames(): Promise<AdminPenNameListResponse> {
    return { items: await this.adminService.listPenNames() };
  }
}
