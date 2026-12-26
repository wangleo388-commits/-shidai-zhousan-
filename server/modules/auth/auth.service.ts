import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, eq, gt, isNull, lt, or, sql } from 'drizzle-orm';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import {
  ADMIN_PERMISSIONS,
  isAccountType,
  isThemeName,
  isUserRole,
  isUserStatus,
  type AccountType,
  type AdminPermission,
  type AuthResponse,
  type AuthUser,
  type RegisterResponse,
  type ThemeName,
  type UserRole,
  type UserStatus,
} from '@shared/api.interface';
import {
  adminPermission,
  appUser,
  inviteCode,
  loginRecord,
} from '@server/database/schema';
import {
  extractPostgresErrorCode,
  type AppUserContext,
} from './auth.types';
import { signAppToken, verifyAppToken } from './token.util';
import type {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  ResubmitDto,
  UpdateProfileDto,
} from './auth.dto';
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface LoginMeta {
  ip: string;
  userAgent: string;
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

/**
 * 班级邀请码形如 XMYZ03xx（XMYZ + 年份两位 + 号数两位）。
 * 用这类码注册的同学是班里的人，免人工审核，注册即通过。
 */
const CLASS_INVITE_CODE_PATTERN = /^XMYZ\d{4}$/i;

function isClassInviteCode(code: string): boolean {
  return CLASS_INVITE_CODE_PATTERN.test(code.trim());
}

function toRole(value: string): UserRole {
  return isUserRole(value) ? value : 'user';
}

function toAccountType(value: string): AccountType {
  return isAccountType(value) ? value : 'browse';
}

function toStatus(value: string): UserStatus {
  return isUserStatus(value) ? value : 'approved';
}

function toTheme(value: string): ThemeName {
  return isThemeName(value) ? value : 'default';
}

function mapPermissionFlags(row: {
  canReviewRegistrations: boolean;
  canReviewArticles: boolean;
  canReviewSubjournals: boolean;
  canModerateComments: boolean;
}): AdminPermission[] {
  const permissions: AdminPermission[] = [];
  if (row.canReviewRegistrations) permissions.push('registration_review');
  if (row.canReviewArticles) permissions.push('article_review');
  if (row.canReviewSubjournals) permissions.push('subjournal_review');
  if (row.canModerateComments) permissions.push('comment_moderation');
  return permissions;
}

function validateRegistrationFields(
  accountType: AccountType,
  email: string | undefined,
): string {
  const normalized = (email ?? '').trim();
  if (accountType === 'creator' && !normalized) {
    throw new BadRequestException('创作账户需要填写联系邮箱');
  }
  if (normalized && !EMAIL_RE.test(normalized)) {
    throw new BadRequestException('联系邮箱格式不正确');
  }
  return normalized;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  private async loadAdminPermissions(
    userId: string,
    role: UserRole,
  ): Promise<AdminPermission[]> {
    if (role === 'admin') return [...ADMIN_PERMISSIONS];
    const rows = await this.db
      .select({
        canReviewRegistrations: adminPermission.canReviewRegistrations,
        canReviewArticles: adminPermission.canReviewArticles,
        canReviewSubjournals: adminPermission.canReviewSubjournals,
        canModerateComments: adminPermission.canModerateComments,
      })
      .from(adminPermission)
      .where(eq(adminPermission.userId, userId))
      .limit(1);
    const row = rows[0];
    return row ? mapPermissionFlags(row) : [];
  }

  private async recordLogin(
    userId: string | null,
    username: string,
    meta: LoginMeta,
    success: boolean,
    reason: string,
  ): Promise<void> {
    try {
      await this.db.insert(loginRecord).values({
        userId,
        username: username.slice(0, 50),
        ip: meta.ip.slice(0, 64),
        userAgent: meta.userAgent.slice(0, 300),
        success,
        reason: reason.slice(0, 120),
      });
    } catch (error: unknown) {
      this.logger.warn(
        `记录登录日志失败: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  async register(dto: RegisterDto): Promise<RegisterResponse> {
    const username = dto.username.trim();
    const nickname = dto.nickname.trim();
    const accountType = dto.accountType;
    const email = validateRegistrationFields(accountType, dto.email);
    const code = dto.inviteCode.trim();
    if (!nickname) {
      throw new BadRequestException('显示名不能为空');
    }

    const existing = await this.db
      .select({ id: appUser.id, status: appUser.status })
      .from(appUser)
      .where(eq(appUser.username, username))
      .limit(1);
    if (existing.length > 0) {
      const found = existing[0];
      if (found.status === 'rejected') {
        throw new ConflictException(
          '该用户名曾被驳回，请从登录页使用「重新提交注册」',
        );
      }
      throw new ConflictException('该用户名已被注册');
    }

    const passwordHash = hashPassword(dto.password);
    const now = new Date();
    let autoApprove = false;
    try {
      await this.db.transaction(async (tx) => {
        const codeRows = await tx
          .select()
          .from(inviteCode)
          .where(sql`upper(${inviteCode.code}) = ${code.toUpperCase()}`)
          .limit(1);
        const found = codeRows[0];
        if (!found) {
          throw new BadRequestException('邀请码无效');
        }
        if (!found.active) {
          throw new BadRequestException('该邀请码已停用');
        }
        if (found.expiresAt && found.expiresAt.getTime() <= now.getTime()) {
          throw new BadRequestException('该邀请码已过期');
        }
        if (found.usedCount >= found.maxUses) {
          throw new BadRequestException('该邀请码使用次数已用完');
        }

        const consumed = await tx
          .update(inviteCode)
          .set({
            usedCount: sql`${inviteCode.usedCount} + 1`,
            updatedAt: now,
          })
          .where(
            and(
              eq(inviteCode.id, found.id),
              eq(inviteCode.active, true),
              lt(inviteCode.usedCount, inviteCode.maxUses),
              or(isNull(inviteCode.expiresAt), gt(inviteCode.expiresAt, now)),
            ),
          )
          .returning({ id: inviteCode.id });
        if (consumed.length === 0) {
          throw new ConflictException('邀请码刚刚被用完，请重新获取');
        }

        autoApprove = isClassInviteCode(found.code);

        await tx.insert(appUser).values({
          username,
          nickname,
          email,
          contactInfo: '',
          showEmail: true,
          showContact: true,
          passwordHash,
          role: 'user',
          accountType,
          status: autoApprove ? 'approved' : 'pending',
          rejectReason: '',
          reviewedAt: autoApprove ? now : null,
          reviewedByName: autoApprove ? '班级邀请码自动通过' : '',
          inviteCode: found.code,
        });
      });

      if (autoApprove) {
        return {
          status: 'approved',
          message: '注册成功，班级邀请码无需审核，可以直接登录了',
        };
      }

      return {
        status: 'pending',
        message: '注册已提交，请等待管理员审核通过后再登录',
      };
    } catch (error: unknown) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      if (extractPostgresErrorCode(error) === '23505') {
        throw new ConflictException('该用户名已被注册');
      }
      this.logger.error(
        '注册失败',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  async resubmit(dto: ResubmitDto): Promise<RegisterResponse> {
    const username = dto.username.trim();
    const nickname = dto.nickname.trim();
    const accountType = dto.accountType;
    const email = validateRegistrationFields(accountType, dto.email);
    if (!nickname) throw new BadRequestException('显示名不能为空');

    const rows = await this.db
      .select()
      .from(appUser)
      .where(eq(appUser.username, username))
      .limit(1);
    const found = rows[0];
    if (!found) {
      throw new NotFoundException('账号不存在，请重新注册');
    }
    if (found.status !== 'rejected') {
      throw new BadRequestException('该账号当前无需重新提交');
    }
    if (!verifyPassword(dto.password, found.passwordHash)) {
      throw new UnauthorizedException('用户名或密码错误');
    }

    await this.db
      .update(appUser)
      .set({
        nickname,
        email,
        accountType,
        status: 'pending',
        rejectReason: '',
        reviewedAt: null,
        updatedAt: new Date(),
      })
      .where(eq(appUser.id, found.id));

    return {
      status: 'pending',
      message: '已重新提交，请等待管理员审核',
    };
  }

  async login(
    dto: LoginDto,
    meta: LoginMeta,
  ): Promise<AuthResponse> {
    const username = dto.username.trim();
    const rows = await this.db
      .select()
      .from(appUser)
      .where(eq(appUser.username, username))
      .limit(1);
    const found = rows[0];
    if (!found || found.isVirtual || !verifyPassword(dto.password, found.passwordHash)) {
      await this.recordLogin(
        found?.id ?? null,
        username,
        meta,
        false,
        '用户名或密码错误',
      );
      throw new UnauthorizedException('用户名或密码错误');
    }

    const status = toStatus(found.status);
    if (status === 'pending') {
      await this.recordLogin(found.id, username, meta, false, '账号待审核');
      throw new ForbiddenException('账号正在等待管理员审核，通过后才能登录');
    }
    if (status === 'rejected') {
      const reason = found.rejectReason || '资料不符合要求';
      await this.recordLogin(
        found.id,
        username,
        meta,
        false,
        `注册被驳回：${reason}`,
      );
      throw new ForbiddenException(
        `注册申请已被驳回：${reason}。可在登录页重新提交注册`,
      );
    }
    if (status === 'banned') {
      await this.recordLogin(found.id, username, meta, false, '账号已封禁');
      throw new ForbiddenException('账号已被封禁，无法登录');
    }

    const role = toRole(found.role);
    const adminPermissions = await this.loadAdminPermissions(found.id, role);
    const user: AuthUser = {
      id: found.id,
      username: found.username,
      nickname: found.nickname,
      email: found.email,
      contactInfo: found.contactInfo,
      showEmail: found.showEmail,
      showContact: found.showContact,
      accountType: toAccountType(found.accountType),
      role,
      status,
      theme: toTheme(found.theme),
      adminPermissions,
    };
    await this.recordLogin(found.id, username, meta, true, '');
    return { token: signAppToken(user.id), user };
  }

  async findById(userId: string): Promise<AppUserContext | null> {
    if (!UUID_RE.test(userId)) return null;
    const rows = await this.db
      .select({
        id: appUser.id,
        username: appUser.username,
        nickname: appUser.nickname,
        email: appUser.email,
        contactInfo: appUser.contactInfo,
        showEmail: appUser.showEmail,
        showContact: appUser.showContact,
        accountType: appUser.accountType,
        role: appUser.role,
        status: appUser.status,
        theme: appUser.theme,
      })
      .from(appUser)
      .where(eq(appUser.id, userId))
      .limit(1);
    const found = rows[0];
    if (!found) return null;
    const role = toRole(found.role);
    const adminPermissions = await this.loadAdminPermissions(found.id, role);
    return {
      id: found.id,
      username: found.username,
      nickname: found.nickname,
      email: found.email,
      contactInfo: found.contactInfo,
      showEmail: found.showEmail,
      showContact: found.showContact,
      accountType: toAccountType(found.accountType),
      role,
      status: toStatus(found.status),
      theme: toTheme(found.theme),
      adminPermissions,
    };
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<AppUserContext> {
    const current = await this.findById(userId);
    if (!current) throw new NotFoundException('用户不存在');

    const updates: Partial<typeof appUser.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (dto.nickname !== undefined) {
      const nickname = dto.nickname.trim();
      if (!nickname) throw new BadRequestException('显示名不能为空');
      updates.nickname = nickname;
    }

    if (dto.email !== undefined) {
      const email = dto.email.trim();
      if (current.accountType === 'creator' && !email) {
        throw new BadRequestException('创作账户需填写联系邮箱');
      }
      if (email && !EMAIL_RE.test(email)) {
        throw new BadRequestException('请输入正确的邮箱地址');
      }
      updates.email = email;
    }

    if (dto.contactInfo !== undefined) {
      const contactInfo = dto.contactInfo.trim();
      if (contactInfo.length > 120) {
        throw new BadRequestException('联系方式最多 120 个字符');
      }
      updates.contactInfo = contactInfo;
    }

    if (dto.showEmail !== undefined) updates.showEmail = dto.showEmail;
    if (dto.showContact !== undefined) updates.showContact = dto.showContact;

    if (Object.keys(updates).length === 1) {
      throw new BadRequestException('没有需要更新的资料');
    }

    const rows = await this.db
      .update(appUser)
      .set(updates)
      .where(eq(appUser.id, userId))
      .returning({ id: appUser.id });
    if (!rows[0]) throw new NotFoundException('用户不存在');
    const updated = await this.findById(userId);
    if (!updated) throw new NotFoundException('用户不存在');
    return updated;
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const rows = await this.db
      .select({ passwordHash: appUser.passwordHash })
      .from(appUser)
      .where(eq(appUser.id, userId))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('用户不存在');
    if (!verifyPassword(dto.oldPassword, found.passwordHash)) {
      throw new BadRequestException('原密码不正确');
    }
    await this.db
      .update(appUser)
      .set({
        passwordHash: hashPassword(dto.newPassword),
        updatedAt: new Date(),
      })
      .where(eq(appUser.id, userId));
  }

  async updateTheme(userId: string, theme: ThemeName): Promise<AppUserContext> {
    const rows = await this.db
      .update(appUser)
      .set({ theme, updatedAt: new Date() })
      .where(eq(appUser.id, userId))
      .returning({ id: appUser.id });
    if (!rows[0]) throw new NotFoundException('用户不存在');
    const updated = await this.findById(userId);
    if (!updated) throw new NotFoundException('用户不存在');
    return updated;
  }

  getUserIdFromToken(token: string): string | null {
    const payload = verifyAppToken(token);
    return payload ? payload.sub : null;
  }
}
