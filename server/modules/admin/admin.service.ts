import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, count, desc, eq, ilike, ne, or, sql, type SQL } from 'drizzle-orm';
import { randomBytes, scryptSync } from 'node:crypto';
import {
  isAccountType,
  isUserRole,
  isUserStatus,
  type AdminOverviewResponse,
  type AdminPenNameItem,
  type AdminRegistrationListResponse,
  type AdminUserItem,
  type AdminUserListResponse,
  type LoginRecordListResponse,
  type UserStatus,
} from '@shared/api.interface';
import {
  appUser,
  article,
  articleView,
  loginRecord,
  penName,
  subjournal,
} from '@server/database/schema';
import { AuditService } from '@server/modules/audit/audit.service';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import type {
  AdminListQueryDto,
  AdminUserQueryDto,
  ReviewDto,
} from './admin.dto';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getTodayStart(): Date {
  const now = new Date();
  const shanghai = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const midnightShanghaiMs = Date.UTC(
    shanghai.getUTCFullYear(),
    shanghai.getUTCMonth(),
    shanghai.getUTCDate(),
  );
  return new Date(midnightShanghaiMs - 8 * 60 * 60 * 1000);
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

@Injectable()
export class AdminService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
    private readonly auditService: AuditService,
  ) {}

  async getOverview(): Promise<AdminOverviewResponse> {
    const todayStart = getTodayStart().toISOString();
    const [
      userRows,
      pendingUserRows,
      articleRows,
      pendingArticleRows,
      subjournalRows,
      pendingSubjournalRows,
      viewRows,
    ] = await Promise.all([
      this.db
        .select({ total: count() })
        .from(appUser)
        .where(eq(appUser.isVirtual, false)),
      this.db
        .select({ total: count() })
        .from(appUser)
        .where(
          and(eq(appUser.status, 'pending'), eq(appUser.isVirtual, false)),
        ),
      this.db.select({ total: count() }).from(article),
      this.db
        .select({ total: count() })
        .from(article)
        .where(eq(article.status, 'pending')),
      this.db.select({ total: count() }).from(subjournal),
      this.db
        .select({ total: count() })
        .from(subjournal)
        .where(eq(subjournal.status, 'pending')),
      this.db
        .select({ total: count() })
        .from(articleView)
        .where(sql`${articleView.createdAt} >= ${todayStart}`),
    ]);
    return {
      userTotal: userRows[0]?.total ?? 0,
      pendingUsers: pendingUserRows[0]?.total ?? 0,
      articleTotal: articleRows[0]?.total ?? 0,
      pendingArticles: pendingArticleRows[0]?.total ?? 0,
      subjournalTotal: subjournalRows[0]?.total ?? 0,
      pendingSubjournals: pendingSubjournalRows[0]?.total ?? 0,
      todayViews: viewRows[0]?.total ?? 0,
    };
  }

  async listUsers(query: AdminUserQueryDto): Promise<AdminUserListResponse> {
    return this.queryUsers(query, false);
  }

  async listRegistrations(
    query: AdminUserQueryDto,
  ): Promise<AdminRegistrationListResponse> {
    return this.queryUsers(query, true);
  }

  private async queryUsers(
    query: AdminUserQueryDto,
    excludeAdmins: boolean,
  ): Promise<AdminUserListResponse> {
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1;
    const pageSize =
      query.pageSize && query.pageSize > 0
        ? Math.min(Math.floor(query.pageSize), 50)
        : 20;
    const conditions: SQL[] = [eq(appUser.isVirtual, false)];
    const search = query.search?.trim();
    if (search) {
      const pattern = `%${search.replace(/%/g, '')}%`;
      conditions.push(
        or(
          ilike(appUser.username, pattern),
          ilike(appUser.nickname, pattern),
          ilike(appUser.email, pattern),
        ) as SQL,
      );
    }
    if (query.status) conditions.push(eq(appUser.status, query.status));
    if (query.accountType) {
      conditions.push(eq(appUser.accountType, query.accountType));
    }
    if (excludeAdmins) conditions.push(ne(appUser.role, 'admin'));
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          id: appUser.id,
          username: appUser.username,
          nickname: appUser.nickname,
          email: appUser.email,
          accountType: appUser.accountType,
          role: appUser.role,
          status: appUser.status,
          rejectReason: appUser.rejectReason,
          reviewedByName: appUser.reviewedByName,
          reviewedAt: appUser.reviewedAt,
          inviteCode: appUser.inviteCode,
          createdAt: appUser.createdAt,
          articleCount: sql<number>`(select count(*)::int from article a where a.author_id = app_user.id)`,
        })
        .from(appUser)
        .where(where)
        .orderBy(desc(appUser.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db.select({ total: count() }).from(appUser).where(where),
    ]);
    const items: AdminUserItem[] = rows.map((row) => ({
      id: row.id,
      username: row.username,
      nickname: row.nickname,
      email: row.email,
      accountType: isAccountType(row.accountType) ? row.accountType : 'browse',
      role: isUserRole(row.role) ? row.role : 'user',
      status: isUserStatus(row.status) ? row.status : 'approved',
      rejectReason: row.rejectReason,
      articleCount: row.articleCount,
      reviewedByName: row.reviewedByName,
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
      inviteCode: row.inviteCode,
      createdAt: row.createdAt.toISOString(),
    }));
    return { items, total: totalRows[0]?.total ?? 0 };
  }

  private async findUser(id: string): Promise<{
    id: string;
    username: string;
    nickname: string;
    role: string;
    status: UserStatus;
  }> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('用户不存在');
    const rows = await this.db
      .select({
        id: appUser.id,
        username: appUser.username,
        nickname: appUser.nickname,
        role: appUser.role,
        status: appUser.status,
      })
      .from(appUser)
      .where(eq(appUser.id, id))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('用户不存在');
    return {
      id: found.id,
      username: found.username,
      nickname: found.nickname,
      role: found.role,
      status: isUserStatus(found.status) ? found.status : 'approved',
    };
  }

  async reviewUser(
    id: string,
    dto: ReviewDto,
    actor: AppUserContext,
  ): Promise<{ id: string; status: UserStatus; rejectReason: string }> {
    const user = await this.findUser(id);
    if (user.role === 'admin') {
      throw new BadRequestException('不能审核超级管理员账号');
    }
    const reason = dto.rejectReason?.trim() ?? '';
    if (!dto.approve && !reason) {
      throw new BadRequestException('驳回注册申请需要填写理由');
    }
    const status: UserStatus = dto.approve ? 'approved' : 'rejected';
    const now = new Date();
    await this.db
      .update(appUser)
      .set({
        status,
        rejectReason: dto.approve ? '' : reason,
        reviewedBy: actor.id,
        reviewedByName: actor.nickname,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(appUser.id, id));
    await this.auditService.record({
      actor,
      module: 'registration',
      action: dto.approve ? 'approve' : 'reject',
      targetType: 'user',
      targetId: id,
      targetTitle: `${user.nickname}（@${user.username}）`,
      reason: dto.approve ? '' : reason,
    });
    return { id, status, rejectReason: dto.approve ? '' : reason };
  }

  async updateUserStatus(
    id: string,
    status: 'approved' | 'banned',
  ): Promise<{ id: string; status: UserStatus }> {
    const user = await this.findUser(id);
    if (user.role === 'admin') {
      throw new ForbiddenException('不能封禁超级管理员账号');
    }
    await this.db
      .update(appUser)
      .set({ status, updatedAt: new Date() })
      .where(eq(appUser.id, id));
    return { id, status };
  }

  async resetPassword(
    id: string,
    newPassword: string,
  ): Promise<{ id: string; ok: boolean }> {
    await this.findUser(id);
    await this.db
      .update(appUser)
      .set({
        passwordHash: hashPassword(newPassword),
        updatedAt: new Date(),
      })
      .where(eq(appUser.id, id));
    return { id, ok: true };
  }

  async listLoginRecords(
    id: string,
    query: AdminListQueryDto,
  ): Promise<LoginRecordListResponse> {
    if (!UUID_PATTERN.test(id)) throw new NotFoundException('用户不存在');
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1;
    const pageSize =
      query.pageSize && query.pageSize > 0
        ? Math.min(Math.floor(query.pageSize), 50)
        : 20;
    const where = eq(loginRecord.userId, id);
    const [rows, totalRows] = await Promise.all([
      this.db
        .select()
        .from(loginRecord)
        .where(where)
        .orderBy(desc(loginRecord.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db.select({ total: count() }).from(loginRecord).where(where),
    ]);
    return {
      items: rows.map((row) => ({
        id: row.id,
        userId: row.userId,
        username: row.username,
        ip: row.ip,
        userAgent: row.userAgent,
        success: row.success,
        reason: row.reason,
        createdAt: row.createdAt.toISOString(),
      })),
      total: totalRows[0]?.total ?? 0,
    };
  }

  async listPenNames(): Promise<AdminPenNameItem[]> {
    const rows = await this.db
      .select({
        id: penName.id,
        userId: penName.userId,
        ownerNickname: appUser.nickname,
        name: penName.name,
        articleCount: sql<number>`(select count(*)::int from article a where a.pen_name_id = pen_name.id)`,
      })
      .from(penName)
      .innerJoin(appUser, eq(penName.userId, appUser.id))
      .where(eq(appUser.status, 'approved'))
      .orderBy(penName.name)
      .limit(500);
    return rows;
  }
}
