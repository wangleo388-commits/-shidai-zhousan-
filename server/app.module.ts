import { APP_FILTER } from '@nestjs/core';
import { Module } from '@nestjs/common';

import { DatabaseModule } from './database/database.module';
import { GlobalExceptionFilter } from './common/filters/exception.filter';
import { ActivitiesModule } from './modules/activities/activities.module';
import { AccessLogModule } from './modules/access-log/access-log.module';
import { AdminModule } from './modules/admin/admin.module';
import { ArticlesModule } from './modules/articles/articles.module';
import { JournalModule } from './modules/journal/journal.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthController } from './modules/health/health.controller';
import { LeaderboardModule } from './modules/leaderboard/leaderboard.module';
import { PenNamesModule } from './modules/pen-names/pen-names.module';
import { PollsModule } from './modules/polls/polls.module';
import { SettingsModule } from './modules/settings/settings.module';
import { SubjournalsModule } from './modules/subjournals/subjournals.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { UsersModule } from './modules/users/users.module';
import { ViewModule } from './modules/view/view.module';
import { VirtualUsersModule } from './modules/virtual-users/virtual-users.module';
import { NotificationsModule } from './modules/notifications/notifications.module';

@Module({
  imports: [
    // 自建数据库连接（DATABASE_URL），不再依赖平台注入
    DatabaseModule,
    // ====== 业务模块 ======
    AuditModule,
    AccessLogModule,
    AuthModule,
    AdminModule,
    PenNamesModule,
    UsersModule,
    SubjournalsModule,
    ArticlesModule,
    JournalModule,
    LeaderboardModule,
    ActivitiesModule,
    SettingsModule,
    PollsModule,
    UploadsModule,
    VirtualUsersModule,
    NotificationsModule,
    // ⚠️ ViewModule 是兜底路由模块，必须最后注册
    ViewModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
