import { Module } from '@nestjs/common';
import { AuditModule } from '@server/modules/audit/audit.module';
import { AuthModule } from '@server/modules/auth/auth.module';
import { SubjournalsModule } from '@server/modules/subjournals/subjournals.module';
import { JournalModule } from '@server/modules/journal/journal.module';
import { NotificationsModule } from '@server/modules/notifications/notifications.module';
import { ArticlesController } from './articles.controller';
import { ArticlesService } from './articles.service';
import { ArticleInteractionsService } from './article-interactions.service';

@Module({
  imports: [AuthModule, SubjournalsModule, AuditModule, JournalModule, NotificationsModule],
  controllers: [ArticlesController],
  providers: [ArticlesService, ArticleInteractionsService],
  exports: [ArticlesService],
})
export class ArticlesModule {}
