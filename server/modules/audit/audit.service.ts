import { Inject, Injectable } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import {
  isAuditAction,
  isAuditModule,
  type AdminActorRole,
  type AdminAuditLogItem,
  type AdminAuditLogListResponse,
  type AdminAuditLogQuery,
  type AuditAction,
  type AuditModule,
  type UserRole,
} from '@shared/api.interface';
import { adminAuditLog } from '@server/database/schema';

export interface AuditActor {
  id: string;
  nickname: string;
  role: UserRole;
}

export interface AuditRecordInput {
  actor: AuditActor;
  module: AuditModule;
  action: AuditAction;
  targetType: string;
  targetId?: string | null;
  targetTitle: string;
  reason?: string;
}

@Injectable()
export class AuditService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  async record(input: AuditRecordInput): Promise<void> {
    const actorRole: AdminActorRole =
      input.actor.role === 'admin' ? 'admin' : 'limited_admin';
    await this.db.insert(adminAuditLog).values({
      actorId: input.actor.id,
      actorName: input.actor.nickname,
      actorRole,
      module: input.module,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      targetTitle: input.targetTitle.slice(0, 200),
      reason: (input.reason ?? '').slice(0, 300),
    });
  }

  async list(query: AdminAuditLogQuery): Promise<AdminAuditLogListResponse> {
    const page = query.page && query.page > 0 ? Math.floor(query.page) : 1;
    const pageSize =
      query.pageSize && query.pageSize > 0
        ? Math.min(Math.floor(query.pageSize), 50)
        : 20;
    const conditions: SQL[] = [];
    if (query.module) conditions.push(eq(adminAuditLog.module, query.module));
    if (query.action) conditions.push(eq(adminAuditLog.action, query.action));
    const where = conditions.length > 0 ? and(...conditions) : undefined;
    const [rows, totalRows] = await Promise.all([
      this.db
        .select({
          id: adminAuditLog.id,
          actorId: adminAuditLog.actorId,
          actorName: adminAuditLog.actorName,
          actorRole: adminAuditLog.actorRole,
          module: adminAuditLog.module,
          action: adminAuditLog.action,
          targetType: adminAuditLog.targetType,
          targetId: adminAuditLog.targetId,
          targetTitle: adminAuditLog.targetTitle,
          reason: adminAuditLog.reason,
          createdAt: adminAuditLog.createdAt,
        })
        .from(adminAuditLog)
        .where(where)
        .orderBy(desc(adminAuditLog.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      this.db.select({ total: count() }).from(adminAuditLog).where(where),
    ]);
    const items: AdminAuditLogItem[] = rows.map((row) => ({
      id: row.id,
      actorId: row.actorId,
      actorName: row.actorName,
      actorRole: row.actorRole === 'admin' ? 'admin' : 'limited_admin',
      module: isAuditModule(row.module) ? row.module : 'permission',
      action: isAuditAction(row.action) ? row.action : 'update',
      targetType: row.targetType,
      targetId: row.targetId,
      targetTitle: row.targetTitle,
      reason: row.reason,
      createdAt: row.createdAt.toISOString(),
    }));
    return { items, total: totalRows[0]?.total ?? 0 };
  }
}
