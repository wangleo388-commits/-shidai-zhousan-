import {
  UnauthorizedException,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import type { AppRequest, AppUserContext } from './auth.types';

export const CurrentAppUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AppUserContext => {
    const request = ctx.switchToHttp().getRequest<AppRequest>();
    if (!request.appUser) {
      throw new UnauthorizedException('请先登录');
    }
    return request.appUser;
  },
);

export const OptionalAppUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AppUserContext | undefined => {
    const request = ctx.switchToHttp().getRequest<AppRequest>();
    return request.appUser;
  },
);
