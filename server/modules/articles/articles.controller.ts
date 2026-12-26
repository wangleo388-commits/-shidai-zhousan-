import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { createHash } from 'node:crypto';
import type {
  ArticleComment,
  ArticleDetail,
  ArticleListResponse,
  CommentListResponse,
  DeleteArticleResponse,
  DeleteCommentResponse,
  LikeResponse,
  ViewResponse,
} from '@shared/api.interface';
import {
  AppAuthGuard,
  OptionalAppAuthGuard,
} from '@server/modules/auth/auth.guard';
import {
  CurrentAppUser,
  OptionalAppUser,
} from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import {
  ArticleListQueryDto,
  CreateArticleDto,
  CreateCommentDto,
  UpdateArticleDto,
} from './articles.dto';
import { ArticlesService } from './articles.service';
import { ArticleInteractionsService } from './article-interactions.service';

function buildViewerKey(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  const forwardedText = Array.isArray(forwarded)
    ? forwarded.join(',')
    : forwarded ?? '';
  const ip = forwardedText.split(',')[0]?.trim() || req.ip || 'unknown';
  const userAgent =
    typeof req.headers['user-agent'] === 'string'
      ? req.headers['user-agent']
      : '';
  return createHash('sha256').update(`${ip}|${userAgent}`).digest('hex');
}

@Controller('api/articles')
export class ArticlesController {
  constructor(
    private readonly articlesService: ArticlesService,
    private readonly interactionsService: ArticleInteractionsService,
  ) {}

  @Get()
  list(@Query() query: ArticleListQueryDto): Promise<ArticleListResponse> {
    return this.articlesService.listPublic(query);
  }

  @Get('mine')
  @UseGuards(AppAuthGuard)
  mine(
    @CurrentAppUser() user: AppUserContext,
    @Query() query: ArticleListQueryDto,
  ): Promise<ArticleListResponse> {
    return this.articlesService.listMine(user.id, query);
  }

  @Get(':id')
  @UseGuards(OptionalAppAuthGuard)
  detail(
    @Param('id') id: string,
    @OptionalAppUser() user?: AppUserContext,
  ): Promise<ArticleDetail> {
    return this.articlesService.getDetail(id, user);
  }

  @Post()
  @UseGuards(AppAuthGuard)
  create(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: CreateArticleDto,
  ): Promise<ArticleDetail> {
    return this.articlesService.create(user, dto);
  }

  @Patch(':id')
  @UseGuards(AppAuthGuard)
  update(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Body() dto: UpdateArticleDto,
  ): Promise<ArticleDetail> {
    return this.articlesService.update(user, id, dto);
  }

  @Delete(':id')
  @UseGuards(AppAuthGuard)
  remove(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
  ): Promise<DeleteArticleResponse> {
    return this.articlesService.remove(user, id);
  }

  @Post(':id/view')
  recordView(
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<ViewResponse> {
    return this.articlesService.recordView(id, buildViewerKey(req));
  }

  @Post(':id/likes')
  @UseGuards(AppAuthGuard)
  like(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
  ): Promise<LikeResponse> {
    return this.interactionsService.like(user, id);
  }

  @Delete(':id/likes')
  @UseGuards(AppAuthGuard)
  unlike(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
  ): Promise<LikeResponse> {
    return this.interactionsService.unlike(user, id);
  }

  @Get(':id/comments')
  listComments(@Param('id') id: string): Promise<CommentListResponse> {
    return this.interactionsService.listComments(id);
  }

  @Post(':id/comments')
  @UseGuards(AppAuthGuard)
  addComment(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
  ): Promise<ArticleComment> {
    return this.interactionsService.addComment(
      user,
      id,
      dto.content,
      dto.parentId,
    );
  }

  @Delete(':id/comments/:commentId')
  @UseGuards(AppAuthGuard)
  deleteComment(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Param('commentId') commentId: string,
  ): Promise<DeleteCommentResponse> {
    return this.interactionsService.deleteComment(user, id, commentId);
  }
}
