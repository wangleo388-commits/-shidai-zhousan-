import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import {
  AdminJournalController,
  JournalController,
} from './journal.controller';
import { JournalService } from './journal.service';

@Module({
  imports: [AuthModule],
  controllers: [JournalController, AdminJournalController],
  providers: [JournalService],
  exports: [JournalService],
})
export class JournalModule {}
