import { Module } from '@nestjs/common';
import { AuditModule } from '@server/modules/audit/audit.module';
import { AuthModule } from '@server/modules/auth/auth.module';
import { SubjournalsController } from './subjournals.controller';
import { SubjournalsService } from './subjournals.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [SubjournalsController],
  providers: [SubjournalsService],
  exports: [SubjournalsService],
})
export class SubjournalsModule {}
