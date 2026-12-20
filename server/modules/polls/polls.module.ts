import { Module } from '@nestjs/common';
import { AuthModule } from '@server/modules/auth/auth.module';
import { AdminPollsController } from './admin-polls.controller';
import { PollsController } from './polls.controller';
import { PollsService } from './polls.service';

@Module({
  imports: [AuthModule],
  controllers: [PollsController, AdminPollsController],
  providers: [PollsService],
  exports: [PollsService],
})
export class PollsModule {}
