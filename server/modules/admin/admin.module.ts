import { Module } from '@nestjs/common';
import { ArticlesModule } from '@server/modules/articles/articles.module';
import { AuditModule } from '@server/modules/audit/audit.module';
import { AuthModule } from '@server/modules/auth/auth.module';
import { SettingsModule } from '@server/modules/settings/settings.module';
import { SubjournalsModule } from '@server/modules/subjournals/subjournals.module';
import { AdminContentController } from './admin-content.controller';
import { AdminPermissionsController } from './admin-permissions.controller';
import { AdminReviewController } from './admin-review.controller';
import { AdminSiteController } from './admin-site.controller';
import { AdminController } from './admin.controller';
import { AdminContentService } from './admin-content.service';
import { AdminPermissionService } from './admin-permission.service';
import { AdminService } from './admin.service';
import { AdminSiteService } from './admin-site.service';

@Module({
  imports: [
    AuthModule,
    SettingsModule,
    ArticlesModule,
    SubjournalsModule,
    AuditModule,
  ],
  controllers: [
    AdminController,
    AdminReviewController,
    AdminPermissionsController,
    AdminContentController,
    AdminSiteController,
  ],
  providers: [
    AdminService,
    AdminContentService,
    AdminSiteService,
    AdminPermissionService,
  ],
})
export class AdminModule {}
