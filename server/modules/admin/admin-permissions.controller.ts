import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  AdminAuditLogListResponse,
  AdminPermissionListResponse,
  UpdateAdminPermissionsResponse,
} from '@shared/api.interface';
import { AdminGuard } from '@server/modules/auth/auth.guard';
import { CurrentAppUser } from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { AuditService } from '@server/modules/audit/audit.service';
import {
  AdminAuditLogQueryDto,
  UpdateAdminPermissionsDto,
} from './admin.dto';
import { AdminPermissionService } from './admin-permission.service';

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminPermissionsController {
  constructor(
    private readonly permissionService: AdminPermissionService,
    private readonly auditService: AuditService,
  ) {}

  @Get('permissions')
  listPermissions(): Promise<AdminPermissionListResponse> {
    return this.permissionService.listPermissions();
  }

  @Put('permissions/:userId')
  setPermissions(
    @Param('userId') userId: string,
    @Body() dto: UpdateAdminPermissionsDto,
    @CurrentAppUser() actor: AppUserContext,
  ): Promise<UpdateAdminPermissionsResponse> {
    return this.permissionService.setPermissions(userId, dto.permissions, actor);
  }

  @Delete('permissions/:userId')
  revokePermissions(
    @Param('userId') userId: string,
    @CurrentAppUser() actor: AppUserContext,
  ): Promise<UpdateAdminPermissionsResponse> {
    return this.permissionService.revokePermissions(userId, actor);
  }

  @Get('audit-logs')
  listAuditLogs(
    @Query() query: AdminAuditLogQueryDto,
  ): Promise<AdminAuditLogListResponse> {
    return this.auditService.list(query);
  }
}
