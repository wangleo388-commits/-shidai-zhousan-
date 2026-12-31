import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type {
  ArticleLikeLogListResponse,
  ArticleLikeLogQuery,
  SiteAccessLogListResponse,
  SiteAccessLogQuery,
} from '@shared/api.interface';
import { AdminGuard } from '../auth/auth.guard';
import { AuthService } from '../auth/auth.service';
import { AccessLogService } from './access-log.service';

function readIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const text = Array.isArray(forwarded) ? forwarded.join(',') : forwarded ?? '';
  return text.split(',')[0]?.trim() || req.ip || 'unknown';
}

function readUserAgent(req: Request): string {
  return typeof req.headers['user-agent'] === 'string'
    ? req.headers['user-agent']
    : '';
}

function readBearerToken(req: Request): string | null {
  const credential = req.headers['x-app-auth-token'];
  if (typeof credential !== 'string') return null;
  const match = /^Bearer\s+([^\s]+)$/i.exec(credential);
  return match ? match[1] : null;
}

@Controller()
export class AccessLogController {
  constructor(
    private readonly accessLogService: AccessLogService,
    private readonly authService: AuthService,
  ) {}

  @Post('api/access-log/visit')
  async recordVisit(
    @Req() req: Request,
    @Body() body: { path?: string },
  ): Promise<{ ok: true }> {
    const token = readBearerToken(req);
    const userId = token ? this.authService.getUserIdFromToken(token) : null;
    await this.accessLogService.recordVisit({
      ip: readIp(req),
      userId,
      path: body?.path ?? '/',
      userAgent: readUserAgent(req),
    });
    return { ok: true };
  }

  @Get('api/admin/access-log')
  @UseGuards(AdminGuard)
  listVisits(
    @Query() query: SiteAccessLogQuery,
  ): Promise<SiteAccessLogListResponse> {
    return this.accessLogService.listVisits(query);
  }

  @Get('api/admin/access-log/likes')
  @UseGuards(AdminGuard)
  listLikes(
    @Query() query: ArticleLikeLogQuery,
  ): Promise<ArticleLikeLogListResponse> {
    return this.accessLogService.listLikes(query);
  }
}
