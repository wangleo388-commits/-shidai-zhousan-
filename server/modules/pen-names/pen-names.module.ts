import { Module } from '@nestjs/common';
import { AuthModule } from '@server/modules/auth/auth.module';
import { PenNamesController } from './pen-names.controller';
import { PenNamesService } from './pen-names.service';

@Module({
  imports: [AuthModule],
  controllers: [PenNamesController],
  providers: [PenNamesService],
  exports: [PenNamesService],
})
export class PenNamesModule {}
