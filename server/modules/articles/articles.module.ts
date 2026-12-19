import { Module } from '@nestjs/common';
import { AuditModule } from '@server/modules/audit/audit.module';
import { AuthModule } from '@server/modules/auth/auth.module';
import { SubjournalsModule } from '@server/modules/subjournals/subjournals.module';
import { ArticlesController } from './articles.controller';
import { ArticlesService } from './articles.service';
import { ArticleInteractionsService } from './article-interactions.service';

@Module({
  imports: [AuthModule, SubjournalsModule, AuditModule],
  controllers: [ArticlesController],
  providers: [ArticlesService, ArticleInteractionsService],
  exports: [ArticlesService],
})
export class ArticlesModule {}
