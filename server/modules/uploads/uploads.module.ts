import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { UploadsController, UploadsServeController } from './uploads.controller';

@Module({
  imports: [AuthModule],
  controllers: [UploadsController, UploadsServeController],
})
export class UploadsModule {}
