import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import {
  isAccountType,
  isContentStatus,
  type ArticleSummary,
  type ProfilePenName,
  type SubjournalEditorItem,
  type SubjournalSummary,
  type UserProfileResponse,
} from '@shared/api.interface';
import {
  appUser,
  article,
  penName,
  subjournal,
  subjournalEditor,
} from '@server/database/schema';
import {
  articleSummarySelect,
  mapArticleSummary,
} from '@server/modules/articles/articles.service';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class UsersService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  async getPublicProfile(userId: string): Promise<UserProfileResponse> {
    if (!UUID_RE.test(userId)) {
      throw new NotFoundException('用户不存在');
    }
    const userRows = await this.db
      .select({
        id: appUser.id,
        nickname: appUser.nickname,
        email: appUser.email,
        contactInfo: appUser.contactInfo,
        showEmail: appUser.showEmail,
        showContact: appUser.showContact,
        accountType: appUser.accountType,
        status: appUser.status,
        isVirtual: appUser.isVirtual,
        createdAt: appUser.createdAt,
      })
      .from(appUser)
      .where(eq(appUser.id, userId))
      .limit(1);
    const user = userRows[0];
    if (!user || user.status !== 'approved' || user.isVirtual) {
      throw new NotFoundException('用户不存在');
    }

    const penRows = await this.db
      .select({ id: penName.id, name: penName.name })
      .from(penName)
      .where(eq(penName.userId, userId))
      .orderBy(asc(penName.createdAt));
    const penNameIds = penRows.map((row) => row.id);

    const articleRows =
      penNameIds.length > 0
        ? await this.db
            .select(articleSummarySelect)
            .from(article)
            .innerJoin(subjournal, eq(article.subjournalId, subjournal.id))
            .innerJoin(appUser, eq(article.authorId, appUser.id))
            .where(
              and(
                inArray(article.penNameId, penNameIds),
                eq(article.status, 'approved'),
                eq(appUser.status, 'approved'),
                eq(subjournal.status, 'approved'),
                eq(subjournal.isActive, true),
              ),
            )
            .orderBy(desc(article.publishedAt), desc(article.createdAt))
        : [];
    const articlesByPen = new Map<string, ArticleSummary[]>();
    for (const row of articleRows) {
      const summary = mapArticleSummary(row);
      if (!summary.penNameId) continue;
      const list = articlesByPen.get(summary.penNameId) ?? [];
      list.push(summary);
      articlesByPen.set(summary.penNameId, list);
    }
    const penNames: ProfilePenName[] = penRows.map((row) => ({
      id: row.id,
      name: row.name,
      articles: articlesByPen.get(row.id) ?? [],
    }));

    const editorshipRows = await this.db
      .select({
        id: subjournal.id,
        name: subjournal.name,
        tagline: subjournal.tagline,
        coverUrl: subjournal.coverUrl,
        themeColor: subjournal.themeColor,
        ownerId: subjournal.ownerId,
        ownerName: subjournal.ownerName,
        status: subjournal.status,
        isActive: subjournal.isActive,
        rejectReason: subjournal.rejectReason,
        reviewedByName: subjournal.reviewedByName,
        reviewedAt: subjournal.reviewedAt,
        createdAt: subjournal.createdAt,
        articleCount: sql<number>`(select count(*)::int from article a join app_user u on u.id = a.author_id where a.subjournal_id = subjournal.id and a.status = 'approved' and u.status = 'approved')`,
      })
      .from(subjournal)
      .where(
        and(
          eq(subjournal.status, 'approved'),
          eq(subjournal.isActive, true),
          sql`exists (select 1 from subjournal_editor e where e.subjournal_id = subjournal.id and e.user_id = ${userId})`,
        ),
      )
      .orderBy(asc(subjournal.createdAt));

    const editorsBySub = new Map<string, SubjournalEditorItem[]>();
    if (editorshipRows.length > 0) {
      const editorRows = await this.db
        .select({
          id: subjournalEditor.id,
          subjournalId: subjournalEditor.subjournalId,
          userId: subjournalEditor.userId,
          penNameId: subjournalEditor.penNameId,
          displayName: subjournalEditor.displayName,
        })
        .from(subjournalEditor)
        .where(
          inArray(
            subjournalEditor.subjournalId,
            editorshipRows.map((row) => row.id),
          ),
        )
        .orderBy(asc(subjournalEditor.createdAt));
      for (const row of editorRows) {
        const list = editorsBySub.get(row.subjournalId) ?? [];
        list.push({
          id: row.id,
          userId: row.userId,
          penNameId: row.penNameId,
          displayName: row.displayName,
        });
        editorsBySub.set(row.subjournalId, list);
      }
    }

    const editorships: SubjournalSummary[] = editorshipRows.map((row) => ({
      id: row.id,
      name: row.name,
      tagline: row.tagline,
      coverUrl: row.coverUrl,
      themeColor: row.themeColor,
      ownerId: row.ownerId,
      ownerName: row.ownerName,
      status: isContentStatus(row.status) ? row.status : 'approved',
      isActive: row.isActive,
      rejectReason: row.rejectReason,
      editors: editorsBySub.get(row.id) ?? [],
      articleCount: row.articleCount,
      reviewedByName: row.reviewedByName,
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));

    return {
      id: user.id,
      nickname: user.nickname,
      email: user.showEmail ? user.email : '',
      contactInfo: user.showContact ? user.contactInfo : '',
      showEmail: user.showEmail,
      showContact: user.showContact,
      accountType: isAccountType(user.accountType) ? user.accountType : 'browse',
      createdAt: user.createdAt.toISOString(),
      penNames,
      editorships,
    };
  }
}
