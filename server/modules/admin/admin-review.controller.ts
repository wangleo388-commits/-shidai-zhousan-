import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  AdminCommentListResponse,
  AdminRegistrationListResponse,
  ArticleListResponse,
  ArticleSummary,
  SubjournalListResponse,
  SubjournalSummary,
  UserStatus,
} from '@shared/api.interface';
import {
  AdminPermissionGuard,
  RequireAdminPermission,
} from '@server/modules/auth/auth.guard';
import { CurrentAppUser } from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import { SubjournalsService } from '@server/modules/subjournals/subjournals.service';
import {
  AdminArticleQueryDto,
  AdminCommentQueryDto,
  AdminUserQueryDto,
  ReviewDto,
} from './admin.dto';
import { AdminContentService } from './admin-content.service';
import { AdminService } from './admin.service';

@Controller('api/admin')
@UseGuards(AdminPermissionGuard)
export class AdminReviewController {
  constructor(
    private readonly adminService: AdminService,
    private readonly adminContentService: AdminContentService,
    private readonly subjournalsService: SubjournalsService,
  ) {}

  @Get('registrations')
  @RequireAdminPermission('registration_review')
  listRegistrations(
    @Query() query: AdminUserQueryDto,
  ): Promise<AdminRegistrationListResponse> {
    return this.adminService.listRegistrations(query);
  }

  @Patch('users/:id/review')
  @RequireAdminPermission('registration_review')
  reviewUser(
    @Param('id') id: string,
    @Body() dto: ReviewDto,
    @CurrentAppUser() actor: AppUserContext,
  ): Promise<{ id: string; status: UserStatus; rejectReason: string }> {
    return this.adminService.reviewUser(id, dto, actor);
  }

  @Get('articles')
  @RequireAdminPermission('article_review')
  listArticles(
    @Query() query: AdminArticleQueryDto,
  ): Promise<ArticleListResponse> {
    return this.adminContentService.listArticles(query);
  }

  @Patch('articles/:id/review')
  @RequireAdminPermission('article_review')
  reviewArticle(
    @Param('id') id: string,
    @Body() dto: ReviewDto,
    @CurrentAppUser() actor: AppUserContext,
  ): Promise<ArticleSummary> {
    return this.adminContentService.reviewArticle(
      id,
      dto.approve,
      dto.rejectReason,
      actor,
    );
  }

  @Get('subjournals')
  @RequireAdminPermission('subjournal_review')
  async listSubjournals(
    @Query('status') status?: string,
  ): Promise<SubjournalListResponse> {
    return { items: await this.adminContentService.listSubjournals(status) };
  }

  @Patch('subjournals/:id/review')
  @RequireAdminPermission('subjournal_review')
  reviewSubjournal(
    @Param('id') id: string,
    @Body() dto: ReviewDto,
    @CurrentAppUser() actor: AppUserContext,
  ): Promise<SubjournalSummary> {
    return this.subjournalsService.review(id, dto, actor);
  }

  @Get('comments')
  @RequireAdminPermission('comment_moderation')
  listComments(
    @Query() query: AdminCommentQueryDto,
  ): Promise<AdminCommentListResponse> {
    return this.adminContentService.listComments(query);
  }

  @Delete('comments/:id')
  @RequireAdminPermission('comment_moderation')
  deleteComment(
    @Param('id') id: string,
    @CurrentAppUser() actor: AppUserContext,
  ): Promise<{ id: string }> {
    return this.adminContentService.deleteComment(id, actor);
  }
}
