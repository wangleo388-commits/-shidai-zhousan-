import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type {
  AuthResponse,
  AuthUser,
  MeResponse,
  RegisterResponse,
} from '@shared/api.interface';
import { AppAuthGuard } from './auth.guard';
import { AuthService, type LoginMeta } from './auth.service';
import {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  ResubmitDto,
  UpdateProfileDto,
  UpdateThemeDto,
} from './auth.dto';
import { CurrentAppUser } from './current-app-user.decorator';
import type { AppUserContext } from './auth.types';

function toAuthUser(user: AppUserContext): AuthUser {
  return {
    id: user.id,
    username: user.username,
    nickname: user.nickname,
    email: user.email,
    contactInfo: user.contactInfo,
    showEmail: user.showEmail,
    showContact: user.showContact,
    accountType: user.accountType,
    role: user.role,
    status: user.status,
    theme: user.theme,
    adminPermissions: user.adminPermissions,
  };
}

function readLoginMeta(req: Request): LoginMeta {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedText = Array.isArray(forwarded)
    ? forwarded.join(',')
    : forwarded ?? '';
  const ip =
    forwardedText.split(',')[0]?.trim() || req.ip || 'unknown';
  const userAgent =
    typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent']
      : '';
  return { ip, userAgent };
}

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto): Promise<RegisterResponse> {
    return this.authService.register(dto);
  }

  @Post('resubmit')
  resubmit(@Body() dto: ResubmitDto): Promise<RegisterResponse> {
    return this.authService.resubmit(dto);
  }

  @Post('login')
  login(
    @Body() dto: LoginDto,
    @Req() req: Request,
  ): Promise<AuthResponse> {
    return this.authService.login(dto, readLoginMeta(req));
  }

  @Get('me')
  @UseGuards(AppAuthGuard)
  async me(@CurrentAppUser() user: AppUserContext): Promise<MeResponse> {
    return { user: toAuthUser(user) };
  }

  @Patch('profile')
  @UseGuards(AppAuthGuard)
  async updateProfile(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: UpdateProfileDto,
  ): Promise<MeResponse> {
    const updated = await this.authService.updateProfile(user.id, dto);
    return { user: toAuthUser(updated) };
  }

  @Patch('password')
  @UseGuards(AppAuthGuard)
  async changePassword(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: ChangePasswordDto,
  ): Promise<{ ok: boolean }> {
    await this.authService.changePassword(user.id, dto);
    return { ok: true };
  }

  @Patch('theme')
  @UseGuards(AppAuthGuard)
  async updateTheme(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: UpdateThemeDto,
  ): Promise<MeResponse> {
    const updated = await this.authService.updateTheme(user.id, dto.theme);
    return { user: toAuthUser(updated) };
  }
}
