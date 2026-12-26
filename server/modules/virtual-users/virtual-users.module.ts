import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { VirtualUsersController } from './virtual-users.controller';
import { VirtualUsersService } from './virtual-users.service';

@Module({
  imports: [AuthModule],
  controllers: [VirtualUsersController],
  providers: [VirtualUsersService],
  exports: [VirtualUsersService],
})
export class VirtualUsersModule {}
