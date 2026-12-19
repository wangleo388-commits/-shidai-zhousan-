import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { desc, eq } from 'drizzle-orm';
import {
  ADMIN_PERMISSIONS,
  ADMIN_PERMISSION_LABELS,
  isAccountType,
  isUserRole,
  isUserStatus,
  type AdminPermission,
  type AdminPermissionGrant,
  type AdminPermissionListResponse,
  type UpdateAdminPermissionsResponse,
} from '@shared/api.interface';
import { adminPermission, appUser } from '@server/database/schema';
import { AuditService } from '@server/modules/audit/audit.service';
import type { AppUserContext } from '@server/modules/auth/auth.types';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PermissionFlags {
  canReviewRegistrations: boolean;
  canReviewArticles: boolean;
  canReviewSubjournals: boolean;
  canModerateComments: boolean;
}

interface PermissionRow extends PermissionFlags {
  userId: string;
  grantedBy: string;
  grantedByName: string;
  grantedAt: Date;
  updatedAt: Date;
}

function toFlags(permissions: AdminPermission[]): PermissionFlags {
  return {
    canReviewRegistrations: permissions.includes('registration_review'),
    canReviewArticles: permissions.includes('article_review'),
    canReviewSubjournals: permissions.includes('subjournal_review'),
    canModerateComments: permissions.includes('comment_moderation'),
  };
}

function fromFlags(row: PermissionFlags): AdminPermission[] {
  const permissions: AdminPermission[] = [];
  if (row.canReviewRegistrations) permissions.push('registration_review');
  if (row.canReviewArticles) permissions.push('article_review');
  if (row.canReviewSubjournals) permissions.push('subjournal_review');
  if (row.canModerateComments) permissions.push('comment_moderation');
  return permissions;
}

@Injectable()
export class AdminPermissionService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly auditService: AuditService,
  ) {}

  async listPermissions(): Promise<AdminPermissionListResponse> {
    const rows = await this.db
      .select({
        userId: adminPermission.userId,
        canReviewRegistrations: adminPermission.canReviewRegistrations,
        canReviewArticles: adminPermission.canReviewArticles,
        canReviewSubjournals: adminPermission.canReviewSubjournals,
        canModerateComments: adminPermission.canModerateComments,
        grantedBy: adminPermission.grantedBy,
        grantedByName: adminPermission.grantedByName,
        grantedAt: adminPermission.grantedAt,
        updatedAt: adminPermission.updatedAt,
        username: appUser.username,
        nickname: appUser.nickname,
        email: appUser.email,
        accountType: appUser.accountType,
        role: appUser.role,
        status: appUser.status,
      })
      .from(adminPermission)
      .innerJoin(appUser, eq(adminPermission.userId, appUser.id))
      .orderBy(desc(adminPermission.grantedAt));
    const items: AdminPermissionGrant[] = rows
      .map((row) => ({
        userId: row.userId,
        username: row.username,
        nickname: row.nickname,
        email: row.email,
        accountType: isAccountType(row.accountType)
          ? row.accountType
          : 'browse',
        role: isUserRole(row.role) ? row.role : 'user',
        status: isUserStatus(row.status) ? row.status : 'approved',
        permissions: fromFlags(row),
        grantedById: row.grantedBy,
        grantedByName: row.grantedByName,
        grantedAt: row.grantedAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }))
      .filter((item) => item.permissions.length > 0);
    return { items };
  }

  async setPermissions(
    userId: string,
    permissions: AdminPermission[],
    actor: AppUserContext,
  ): Promise<UpdateAdminPermissionsResponse> {
    if (!UUID_RE.test(userId)) throw new NotFoundException('用户不存在');
    const targetRows = await this.db
      .select({
        id: appUser.id,
        username: appUser.username,
        nickname: appUser.nickname,
        role: appUser.role,
      })
      .from(appUser)
      .where(eq(appUser.id, userId))
      .limit(1);
    const target = targetRows[0];
    if (!target) throw new NotFoundException('用户不存在');
    if (target.role === 'admin') {
      throw new BadRequestException('不能修改超级管理员权限');
    }
    const nextPermissions = ADMIN_PERMISSIONS.filter((permission) =>
      permissions.includes(permission),
    );
    const existingRows = await this.db
      .select({
        canReviewRegistrations: adminPermission.canReviewRegistrations,
        canReviewArticles: adminPermission.canReviewArticles,
        canReviewSubjournals: adminPermission.canReviewSubjournals,
        canModerateComments: adminPermission.canModerateComments,
      })
      .from(adminPermission)
      .where(eq(adminPermission.userId, userId))
      .limit(1);
    const existing = existingRows[0];
    const targetTitle = `${target.nickname}（@${target.username}）`;

    if (nextPermissions.length === 0) {
      if (existing) {
        await this.db
          .delete(adminPermission)
          .where(eq(adminPermission.userId, userId));
        const previousLabels = fromFlags(existing)
          .map((permission) => ADMIN_PERMISSION_LABELS[permission])
          .join('、');
        await this.auditService.record({
          actor,
          module: 'permission',
          action: 'revoke',
          targetType: 'user',
          targetId: userId,
          targetTitle,
          reason: `收回全部有限管理员权限（原权限：${previousLabels}）`,
        });
      }
      return { userId, permissions: [] };
    }

    const now = new Date();
    const flags = toFlags(nextPermissions);
    const permissionLabels = nextPermissions
      .map((permission) => ADMIN_PERMISSION_LABELS[permission])
      .join('、');
    await this.db
      .insert(adminPermission)
      .values({
        userId,
        ...flags,
        grantedBy: actor.id,
        grantedByName: actor.nickname,
        grantedAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: adminPermission.userId,
        set: {
          ...flags,
          grantedBy: actor.id,
          grantedByName: actor.nickname,
          grantedAt: now,
          updatedAt: now,
        },
      });
    await this.auditService.record({
      actor,
      module: 'permission',
      action: existing ? 'update' : 'grant',
      targetType: 'user',
      targetId: userId,
      targetTitle,
      reason: `权限：${permissionLabels}`,
    });
    return { userId, permissions: nextPermissions };
  }

  async revokePermissions(
    userId: string,
    actor: AppUserContext,
  ): Promise<UpdateAdminPermissionsResponse> {
    return this.setPermissions(userId, [], actor);
  }
}
