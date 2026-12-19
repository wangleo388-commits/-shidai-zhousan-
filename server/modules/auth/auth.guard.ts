import {
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AdminPermission } from '@shared/api.interface';
import { AuthService } from './auth.service';
import type { AppRequest } from './auth.types';

export const ADMIN_PERMISSION_KEY = 'admin_permission';

export const RequireAdminPermission = (permission: AdminPermission) =>
  SetMetadata(ADMIN_PERMISSION_KEY, permission);

function readBearerToken(req: AppRequest): string | null {
  const credential = req.headers['x-app-auth-token'];
  if (typeof credential !== 'string') return null;
  const match = /^Bearer\s+([^\s]+)$/i.exec(credential);
  return match ? match[1] : null;
}

@Injectable()
export class AppAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const token = readBearerToken(req);
    if (!token) {
      throw new UnauthorizedException('请先登录');
    }
    const userId = this.authService.getUserIdFromToken(token);
    if (!userId) {
      throw new UnauthorizedException('登录状态已失效，请重新登录');
    }
    const user = await this.authService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('登录状态已失效，请重新登录');
    }
    if (user.status === 'banned') {
      throw new ForbiddenException('账号已被封禁，无法继续操作');
    }
    if (user.status !== 'approved') {
      throw new ForbiddenException('账号尚未通过审核');
    }
    req.appUser = user;
    return true;
  }
}

@Injectable()
export class OptionalAppAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AppRequest>();
    const token = readBearerToken(req);
    if (!token) return true;
    const userId = this.authService.getUserIdFromToken(token);
    if (!userId) return true;
    const user = await this.authService.findById(userId);
    if (user && user.status === 'approved') {
      req.appUser = user;
    }
    return true;
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly appAuthGuard: AppAuthGuard) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    await this.appAuthGuard.canActivate(context);
    const req = context.switchToHttp().getRequest<AppRequest>();
    if (!req.appUser || req.appUser.role !== 'admin') {
      throw new ForbiddenException('需要超级管理员权限');
    }
    return true;
  }
}

@Injectable()
export class AdminPermissionGuard implements CanActivate {
  constructor(
    private readonly appAuthGuard: AppAuthGuard,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    await this.appAuthGuard.canActivate(context);
    const req = context.switchToHttp().getRequest<AppRequest>();
    const user = req.appUser;
    if (!user) {
      throw new UnauthorizedException('请先登录');
    }
    if (user.role === 'admin') return true;
    const required = this.reflector.getAllAndOverride<
      AdminPermission | undefined
    >(ADMIN_PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    if (!required) {
      throw new ForbiddenException('需要超级管理员权限');
    }
    if (!user.adminPermissions.includes(required)) {
      throw new ForbiddenException('当前账号没有该模块的访问权限');
    }
    return true;
  }
}
