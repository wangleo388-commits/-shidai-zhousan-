import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import {
  isPollRequestStatus,
  isPollStatus,
  type CreatePollRequest,
  type PollItem,
  type PollOptionItem,
  type PollRequestItem,
  type PollStatus,
} from '@shared/api.interface';
import {
  appUser,
  poll,
  pollOption,
  pollRequest,
  pollVote,
} from '@server/database/schema';
import type { AppUserContext } from '@server/modules/auth/auth.types';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface NormalizedPollInput {
  title: string;
  description: string;
  options: string[];
  multiple: boolean;
  maxChoices: number;
  closesAt: Date | null;
}

function normalizeOptions(raw: string[]): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const item of raw) {
    const label = String(item ?? '').trim();
    if (!label) continue;
    if (label.length > 120) {
      throw new BadRequestException('单个选项最多 120 个字符');
    }
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }
  if (labels.length < 2) {
    throw new BadRequestException('至少需要 2 个不同的选项');
  }
  if (labels.length > 200) {
    throw new BadRequestException('最多 200 个选项');
  }
  return labels;
}

function parseClosesAt(value?: string | null): Date | null {
  if (value === undefined || value === null || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('截止时间格式不正确');
  }
  return date;
}

function normalizeInput(input: CreatePollRequest): NormalizedPollInput {
  const title = String(input.title ?? '').trim();
  if (!title) throw new BadRequestException('投票标题不能为空');
  if (title.length > 120) {
    throw new BadRequestException('投票标题最多 120 个字符');
  }
  const description = String(input.description ?? '').trim();
  if (description.length > 1000) {
    throw new BadRequestException('投票说明最多 1000 个字符');
  }
  const options = normalizeOptions(input.options ?? []);
  const multiple = Boolean(input.multiple);
  let maxChoices = multiple ? Number(input.maxChoices ?? 2) : 1;
  if (!Number.isFinite(maxChoices)) maxChoices = 1;
  maxChoices = Math.floor(maxChoices);
  if (maxChoices < 1) maxChoices = 1;
  if (maxChoices > options.length) maxChoices = options.length;
  return {
    title,
    description,
    options,
    multiple,
    maxChoices,
    closesAt: parseClosesAt(input.closesAt),
  };
}

@Injectable()
export class PollsService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  private mapPoll(row: typeof poll.$inferSelect): PollStatus {
    return (isPollStatus(row.status) ? row.status : 'ongoing') as PollStatus;
  }

  private async hydrate(
    rows: Array<typeof poll.$inferSelect>,
    userId?: string,
  ): Promise<PollItem[]> {
    if (rows.length === 0) return [];
    const pollIds = rows.map((row) => row.id);

    const optionRows = await this.db
      .select()
      .from(pollOption)
      .where(inArray(pollOption.pollId, pollIds))
      .orderBy(asc(pollOption.sortOrder), asc(pollOption.createdAt));

    const voteRows = await this.db
      .select({
        pollId: pollVote.pollId,
        optionId: pollVote.optionId,
        votes: sql<number>`cast(count(*) as int)`,
      })
      .from(pollVote)
      .where(inArray(pollVote.pollId, pollIds))
      .groupBy(pollVote.pollId, pollVote.optionId);

    const voterRows = await this.db
      .select({
        pollId: pollVote.pollId,
        voters: sql<number>`cast(count(distinct ${pollVote.userId}) as int)`,
      })
      .from(pollVote)
      .where(inArray(pollVote.pollId, pollIds))
      .groupBy(pollVote.pollId);

    let myVoteRows: Array<{ pollId: string; optionId: string }> = [];
    if (userId) {
      myVoteRows = await this.db
        .select({ pollId: pollVote.pollId, optionId: pollVote.optionId })
        .from(pollVote)
        .where(
          and(
            inArray(pollVote.pollId, pollIds),
            eq(pollVote.userId, userId),
          ),
        );
    }

    const voteCount = new Map<string, number>();
    for (const row of voteRows) {
      voteCount.set(`${row.pollId}:${row.optionId}`, Number(row.votes) || 0);
    }
    const voterCount = new Map<string, number>();
    for (const row of voterRows) {
      voterCount.set(row.pollId, Number(row.voters) || 0);
    }

    return rows.map((row) => {
      const options: PollOptionItem[] = optionRows
        .filter((option) => option.pollId === row.id)
        .map((option) => ({
          id: option.id,
          label: option.label,
          votes: voteCount.get(`${option.pollId}:${option.id}`) ?? 0,
        }));
      const totalVotes = options.reduce((sum, item) => sum + item.votes, 0);
      return {
        id: row.id,
        title: row.title,
        description: row.description,
        status: this.mapPoll(row),
        multiple: row.multiple,
        maxChoices: row.maxChoices,
        closesAt: row.closesAt ? row.closesAt.toISOString() : null,
        createdByName: row.createdByName,
        createdAt: row.createdAt.toISOString(),
        options,
        totalVotes,
        voterCount: voterCount.get(row.id) ?? 0,
        myVotes: myVoteRows
          .filter((vote) => vote.pollId === row.id)
          .map((vote) => vote.optionId),
      };
    });
  }

  async listPublic(userId?: string): Promise<PollItem[]> {
    const rows = await this.db
      .select()
      .from(poll)
      .orderBy(
        sql`case when ${poll.status} = 'ongoing' then 0 else 1 end`,
        desc(poll.createdAt),
      )
      .limit(50);
    return this.hydrate(rows, userId);
  }

  async listAll(): Promise<PollItem[]> {
    const rows = await this.db
      .select()
      .from(poll)
      .orderBy(
        sql`case when ${poll.status} = 'ongoing' then 0 else 1 end`,
        desc(poll.createdAt),
      )
      .limit(200);
    return this.hydrate(rows);
  }

  private isOpen(row: typeof poll.$inferSelect): boolean {
    if (this.mapPoll(row) !== 'ongoing') return false;
    if (row.closesAt && row.closesAt.getTime() < Date.now()) return false;
    return true;
  }

  async getOne(id: string, userId?: string): Promise<PollItem> {
    if (!UUID_RE.test(id)) throw new NotFoundException('投票不存在');
    const rows = await this.db.select().from(poll).where(eq(poll.id, id)).limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('投票不存在');
    const [item] = await this.hydrate([found], userId);
    if (!item) throw new NotFoundException('投票不存在');
    return item;
  }

  async vote(
    user: AppUserContext,
    pollId: string,
    optionIds: string[],
  ): Promise<PollItem> {
    if (!UUID_RE.test(pollId)) throw new NotFoundException('投票不存在');
    const rows = await this.db
      .select()
      .from(poll)
      .where(eq(poll.id, pollId))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('投票不存在');
    if (!this.isOpen(found)) {
      throw new ForbiddenException('该投票已结束，无法继续投票');
    }

    const optionRows = await this.db
      .select({ id: pollOption.id })
      .from(pollOption)
      .where(eq(pollOption.pollId, pollId));
    const validIds = new Set(optionRows.map((row) => row.id));
    const unique = Array.from(new Set(optionIds.map((id) => String(id ?? ''))));
    if (unique.length === 0) {
      throw new BadRequestException('请至少选择一个选项');
    }
    if (unique.some((id) => !validIds.has(id))) {
      throw new BadRequestException('选项不属于该投票');
    }
    const limit = found.multiple ? Math.max(found.maxChoices, 1) : 1;
    if (unique.length > limit) {
      throw new BadRequestException(
        found.multiple ? `最多选择 ${limit} 项` : '该投票为单选',
      );
    }

    await this.db.transaction(async (tx) => {
      await tx
        .delete(pollVote)
        .where(and(eq(pollVote.pollId, pollId), eq(pollVote.userId, user.id)));
      await tx.insert(pollVote).values(
        unique.map((optionId) => ({
          pollId,
          optionId,
          userId: user.id,
        })),
      );
      await tx
        .update(poll)
        .set({ updatedAt: new Date() })
        .where(eq(poll.id, pollId));
    });

    return this.getOne(pollId, user.id);
  }

  async cancelVote(user: AppUserContext, pollId: string): Promise<PollItem> {
    if (!UUID_RE.test(pollId)) throw new NotFoundException('投票不存在');
    const rows = await this.db
      .select({ id: poll.id })
      .from(poll)
      .where(eq(poll.id, pollId))
      .limit(1);
    if (!rows[0]) throw new NotFoundException('投票不存在');
    await this.db
      .delete(pollVote)
      .where(and(eq(pollVote.pollId, pollId), eq(pollVote.userId, user.id)));
    return this.getOne(pollId, user.id);
  }

  private async insertPoll(
    input: NormalizedPollInput,
    createdByName: string,
    sourceRequestId?: string,
  ): Promise<typeof poll.$inferSelect> {
    return this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(poll)
        .values({
          title: input.title,
          description: input.description,
          status: 'ongoing',
          multiple: input.multiple,
          maxChoices: input.maxChoices,
          closesAt: input.closesAt,
          createdByName,
          sourceRequestId: sourceRequestId ?? null,
        })
        .returning();
      const created = inserted[0];
      if (!created) throw new BadRequestException('创建投票失败');
      await tx.insert(pollOption).values(
        input.options.map((label, index) => ({
          pollId: created.id,
          label,
          sortOrder: index,
        })),
      );
      return created;
    });
  }

  async createPoll(
    dto: CreatePollRequest,
    actorName: string,
  ): Promise<PollItem> {
    const input = normalizeInput(dto);
    const created = await this.insertPoll(input, actorName);
    return this.getOne(created.id);
  }

  async updatePoll(
    id: string,
    patch: {
      status?: PollStatus;
      title?: string;
      description?: string;
      closesAt?: string | null;
    },
  ): Promise<PollItem> {
    if (!UUID_RE.test(id)) throw new NotFoundException('投票不存在');
    const rows = await this.db.select().from(poll).where(eq(poll.id, id)).limit(1);
    if (!rows[0]) throw new NotFoundException('投票不存在');

    const update: Partial<typeof poll.$inferInsert> = { updatedAt: new Date() };
    if (patch.status !== undefined) {
      if (!isPollStatus(patch.status)) {
        throw new BadRequestException('投票状态不正确');
      }
      update.status = patch.status;
    }
    if (patch.title !== undefined) {
      const title = patch.title.trim();
      if (!title) throw new BadRequestException('投票标题不能为空');
      if (title.length > 120) {
        throw new BadRequestException('投票标题最多 120 个字符');
      }
      update.title = title;
    }
    if (patch.description !== undefined) {
      const description = patch.description.trim();
      if (description.length > 1000) {
        throw new BadRequestException('投票说明最多 1000 个字符');
      }
      update.description = description;
    }
    if (patch.closesAt !== undefined) {
      update.closesAt = parseClosesAt(patch.closesAt);
    }
    if (Object.keys(update).length === 1) {
      throw new BadRequestException('没有需要更新的内容');
    }
    await this.db.update(poll).set(update).where(eq(poll.id, id));
    return this.getOne(id);
  }

  async deletePoll(id: string): Promise<{ id: string }> {
    if (!UUID_RE.test(id)) throw new NotFoundException('投票不存在');
    const deleted = await this.db
      .delete(poll)
      .where(eq(poll.id, id))
      .returning({ id: poll.id });
    if (!deleted[0]) throw new NotFoundException('投票不存在');
    return { id: deleted[0].id };
  }

  /* ===== 用户申请发起投票 ===== */

  private mapRequest(
    row: typeof pollRequest.$inferSelect,
  ): PollRequestItem {
    let options: string[] = [];
    try {
      const parsed = JSON.parse(row.options) as unknown;
      if (Array.isArray(parsed)) {
        options = parsed.map((item) => String(item));
      }
    } catch {
      options = [];
    }
    return {
      id: row.id,
      userId: row.userId,
      applicantName: row.applicantName,
      title: row.title,
      description: row.description,
      options,
      multiple: row.multiple,
      status: (isPollRequestStatus(row.status) ? row.status : 'pending'),
      reviewNote: row.reviewNote,
      reviewedByName: row.reviewedByName,
      pollId: row.pollId,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async submitRequest(
    user: AppUserContext,
    dto: CreatePollRequest,
  ): Promise<PollRequestItem> {
    const input = normalizeInput(dto);
    const pending = await this.db
      .select({ id: pollRequest.id })
      .from(pollRequest)
      .where(
        and(
          eq(pollRequest.userId, user.id),
          eq(pollRequest.status, 'pending'),
          eq(pollRequest.title, input.title),
        ),
      )
      .limit(1);
    if (pending[0]) {
      throw new BadRequestException('你已经提交过同名投票申请，请等待审核');
    }
    const rows = await this.db
      .insert(pollRequest)
      .values({
        userId: user.id,
        applicantName: user.nickname || user.username,
        title: input.title,
        description: input.description,
        options: JSON.stringify(input.options),
        multiple: input.multiple,
        status: 'pending',
      })
      .returning();
    const created = rows[0];
    if (!created) throw new BadRequestException('提交投票申请失败');
    return this.mapRequest(created);
  }

  async listMyRequests(userId: string): Promise<PollRequestItem[]> {
    const rows = await this.db
      .select()
      .from(pollRequest)
      .where(eq(pollRequest.userId, userId))
      .orderBy(desc(pollRequest.createdAt))
      .limit(50);
    return rows.map((row) => this.mapRequest(row));
  }

  async listRequests(): Promise<PollRequestItem[]> {
    const rows = await this.db
      .select({
        request: pollRequest,
        nickname: appUser.nickname,
        username: appUser.username,
      })
      .from(pollRequest)
      .leftJoin(appUser, eq(pollRequest.userId, appUser.id))
      .orderBy(
        sql`case when ${pollRequest.status} = 'pending' then 0 else 1 end`,
        desc(pollRequest.createdAt),
      )
      .limit(100);
    return rows.map((row) => {
      const item = this.mapRequest(row.request);
      const fallback = row.nickname || row.username;
      return fallback ? { ...item, applicantName: item.applicantName || fallback } : item;
    });
  }

  async reviewRequest(
    id: string,
    approve: boolean,
    note: string,
    actorName: string,
  ): Promise<{ request: PollRequestItem; pollId: string | null }> {
    if (!UUID_RE.test(id)) throw new NotFoundException('投票申请不存在');
    const rows = await this.db
      .select()
      .from(pollRequest)
      .where(eq(pollRequest.id, id))
      .limit(1);
    const found = rows[0];
    if (!found) throw new NotFoundException('投票申请不存在');
    if (found.status !== 'pending') {
      throw new BadRequestException('该申请已处理，无法重复审核');
    }

    if (!approve) {
      const updated = await this.db
        .update(pollRequest)
        .set({
          status: 'rejected',
          reviewNote: note.slice(0, 200),
          reviewedByName: actorName,
          updatedAt: new Date(),
        })
        .where(eq(pollRequest.id, id))
        .returning();
      const row = updated[0];
      if (!row) throw new BadRequestException('审核失败');
      return { request: this.mapRequest(row), pollId: null };
    }

    const options = this.mapRequest(found).options;
    const input = normalizeInput({
      title: found.title,
      description: found.description,
      options,
      multiple: found.multiple,
      maxChoices: found.multiple ? Math.min(2, options.length) : 1,
      closesAt: null,
    });
    const createdPoll = await this.insertPoll(
      input,
      found.applicantName || actorName,
      found.id,
    );
    const updated = await this.db
      .update(pollRequest)
      .set({
        status: 'approved',
        reviewNote: note.slice(0, 200),
        reviewedByName: actorName,
        pollId: createdPoll.id,
        updatedAt: new Date(),
      })
      .where(eq(pollRequest.id, id))
      .returning();
    const row = updated[0];
    if (!row) throw new BadRequestException('审核失败');
    return { request: this.mapRequest(row), pollId: createdPoll.id };
  }
}
