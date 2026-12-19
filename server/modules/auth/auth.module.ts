import { Module } from '@nestjs/common';
import {
  AdminGuard,
  AdminPermissionGuard,
  AppAuthGuard,
  OptionalAppAuthGuard,
} from './auth.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AppAuthGuard,
    OptionalAppAuthGuard,
    AdminGuard,
    AdminPermissionGuard,
  ],
  exports: [
    AuthService,
    AppAuthGuard,
    OptionalAppAuthGuard,
    AdminGuard,
    AdminPermissionGuard,
  ],
})
export class AuthModule {}
