import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';

import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import type {
  JournalArticleOption,
  JournalIssueArticleItem,
  JournalIssueDetail,
  JournalIssueStatus,
  JournalIssueSummary,
  JournalPdfUploadResult,
  JournalReprintStamp,
  SaveJournalIssueRequest,
} from '@shared/api.interface';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const MAX_ARTICLES = 100;

interface MulterPdfFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

interface IssueRow {
  id: string;
  issue_no: number;
  title: string;
  description: string;
  pdf_name: string | null;
  pdf_original_name: string;
  pdf_size: number;
  status: string;
  published_at: Date | string;
  _created_at: Date | string;
  _updated_at: Date | string;
  article_count?: number | string;
}

interface ArticleRow {
  id: string;
  title: string;
  excerpt: string;
  category: string;
  subjournal_id: string;
  subjournal_name: string;
  subjournal_color: string;
  pen_name: string;
  author_nickname: string;
  published_at: Date | string;
  status?: string;
}

function toIso(value: Date | string | null | undefined): string {
  if (!value) return new Date().toISOString();
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function normalizeStatus(value: unknown): JournalIssueStatus {
  return value === 'draft' ? 'draft' : 'published';
}

@Injectable()
export class JournalService {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  private mapIssue(row: IssueRow): JournalIssueSummary {
    return {
      id: row.id,
      issueNo: Number(row.issue_no),
      title: row.title,
      description: row.description ?? '',
      pdfName: row.pdf_name,
      pdfUrl: row.pdf_name ? `/uploads/${row.pdf_name}` : null,
      pdfOriginalName: row.pdf_original_name ?? '',
      pdfSize: Number(row.pdf_size ?? 0),
      status: normalizeStatus(row.status),
      articleCount: Number(row.article_count ?? 0),
      publishedAt: toIso(row.published_at),
      createdAt: toIso(row._created_at),
      updatedAt: toIso(row._updated_at),
    };
  }

  private mapArticle(row: ArticleRow): JournalIssueArticleItem {
    return {
      id: row.id,
      title: row.title,
      excerpt: row.excerpt,
      category: row.category,
      subjournalId: row.subjournal_id,
      subjournalName: row.subjournal_name,
      subjournalColor: row.subjournal_color,
      penName: row.pen_name,
      authorNickname: row.author_nickname,
      publishedAt: toIso(row.published_at),
    };
  }

  private async issueRows(onlyPublished: boolean): Promise<IssueRow[]> {
    const result = await this.db.execute(sql`
      select
        ji.*,
        count(ja.id)::int as article_count
      from journal_issue ji
      left join journal_issue_article ja on ja.issue_id = ji.id
      ${onlyPublished ? sql`where ji.status = 'published'` : sql``}
      group by ji.id
      order by ji.issue_no desc, ji._created_at desc
    `);
    return (Array.isArray(result) ? result : []) as unknown as IssueRow[];
  }

  async listPublished(): Promise<{ items: JournalIssueSummary[] }> {
    const rows = await this.issueRows(true);
    return { items: rows.map((row) => this.mapIssue(row)) };
  }

  async listAll(): Promise<{ items: JournalIssueSummary[] }> {
    const rows = await this.issueRows(false);
    return { items: rows.map((row) => this.mapIssue(row)) };
  }

  private async getIssueRow(id: string): Promise<IssueRow> {
    if (!UUID_RE.test(id)) throw new NotFoundException('总刊期不存在');
    const result = await this.db.execute(sql`
      select ji.*, count(ja.id)::int as article_count
      from journal_issue ji
      left join journal_issue_article ja on ja.issue_id = ji.id
      where ji.id = ${id}
      group by ji.id
      limit 1
    `);
    const rows = (Array.isArray(result) ? result : []) as unknown as IssueRow[];
    if (!rows[0]) throw new NotFoundException('总刊期不存在');
    return rows[0];
  }

  private async listIssueArticles(issueId: string): Promise<JournalIssueArticleItem[]> {
    const result = await this.db.execute(sql`
      select
        a.id, a.title, a.excerpt, a.category,
        a.subjournal_id, s.name as subjournal_name, s.theme_color as subjournal_color,
        a.pen_name, u.nickname as author_nickname, a.published_at
      from journal_issue_article ja
      join article a on a.id = ja.article_id
      join subjournal s on s.id = a.subjournal_id
      join app_user u on u.id = a.author_id
      where ja.issue_id = ${issueId}
      order by ja.sort_order asc, a.published_at desc
    `);
    const rows = (Array.isArray(result) ? result : []) as unknown as ArticleRow[];
    return rows.map((row) => this.mapArticle(row));
  }

  async getPublishedDetail(id: string): Promise<JournalIssueDetail> {
    const row = await this.getIssueRow(id);
    if (normalizeStatus(row.status) !== 'published') {
      throw new NotFoundException('总刊期不存在或尚未发布');
    }
    const articles = await this.listIssueArticles(id);
    return { ...this.mapIssue(row), articles };
  }

  async getAdminDetail(id: string): Promise<JournalIssueDetail> {
    const row = await this.getIssueRow(id);
    const articles = await this.listIssueArticles(id);
    return { ...this.mapIssue(row), articles };
  }

  async listArticleOptions(search?: string): Promise<{ items: JournalArticleOption[] }> {
    const keyword = (search ?? '').trim().slice(0, 80);
    const result = await this.db.execute(sql`
      select
        a.id, a.title, a.excerpt, a.category, a.status,
        a.subjournal_id, s.name as subjournal_name, s.theme_color as subjournal_color,
        a.pen_name, u.nickname as author_nickname, a.published_at
      from article a
      join subjournal s on s.id = a.subjournal_id
      join app_user u on u.id = a.author_id
      where a.status = 'approved'
        and a.is_taken_down = false
        and u.status = 'approved'
        and s.status = 'approved'
        and s.is_active = true
        ${keyword ? sql`and (a.title ilike ${`%${keyword}%`} or a.pen_name ilike ${`%${keyword}%`} or u.nickname ilike ${`%${keyword}%`})` : sql``}
      order by a.published_at desc
      limit 100
    `);
    const rows = (Array.isArray(result) ? result : []) as unknown as ArticleRow[];
    return {
      items: rows.map((row) => ({
        ...this.mapArticle(row),
        status: (row.status ?? 'approved') as JournalArticleOption['status'],
      })),
    };
  }

  async savePdf(file: MulterPdfFile | undefined): Promise<JournalPdfUploadResult> {
    if (!file) throw new BadRequestException('没有收到 PDF 文件');
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdf) throw new BadRequestException('总刊仅支持 PDF 文件');
    if (file.size > MAX_PDF_BYTES) {
      throw new BadRequestException('PDF 不能超过 25MB');
    }

    const pdfName = `${randomUUID()}.pdf`;
    await this.db.execute(sql`
      insert into uploaded_file (name, mime_type, data)
      values (${pdfName}, 'application/pdf', ${file.buffer})
      on conflict (name) do update
      set mime_type = excluded.mime_type, data = excluded.data
    `);

    return {
      pdfName,
      pdfUrl: `/uploads/${pdfName}`,
      pdfOriginalName: file.originalname.slice(0, 255),
      pdfSize: file.size,
    };
  }

  private normalizeArticleIds(articleIds: unknown): string[] {
    if (!Array.isArray(articleIds)) return [];
    const ids = Array.from(
      new Set(
        articleIds
          .filter((id): id is string => typeof id === 'string')
          .map((id) => id.trim())
          .filter((id) => UUID_RE.test(id)),
      ),
    );
    if (ids.length > MAX_ARTICLES) {
      throw new BadRequestException(`每期最多选择 ${MAX_ARTICLES} 篇文章`);
    }
    return ids;
  }

  private async assertArticlesExist(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const result = await this.db.execute(sql`
      select count(*)::int as count
      from article a
      join app_user u on u.id = a.author_id
      join subjournal s on s.id = a.subjournal_id
      where a.id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})
        and a.status = 'approved'
        and a.is_taken_down = false
        and u.status = 'approved'
        and s.status = 'approved'
        and s.is_active = true
    `);
    const rows = (Array.isArray(result) ? result : []) as unknown as Array<{ count: number }>;
    if (Number(rows[0]?.count ?? 0) !== ids.length) {
      throw new BadRequestException('所选文章中包含未审核、下架或不可见的文章');
    }
  }

  private parsePublishedAt(value: string | null | undefined): Date {
    if (!value) return new Date();
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException('发布时间格式不正确');
    }
    return date;
  }

  private validatePayload(body: SaveJournalIssueRequest): {
    issueNo: number;
    title: string;
    description: string;
    status: JournalIssueStatus;
    publishedAt: Date;
  } {
    const issueNo = Number(body.issueNo);
    if (!Number.isInteger(issueNo) || issueNo < 1 || issueNo > 9999) {
      throw new BadRequestException('期号需为 1–9999 的整数');
    }
    const title = (body.title ?? '').trim().slice(0, 200);
    if (!title) throw new BadRequestException('请输入总刊标题');
    const description = (body.description ?? '').trim().slice(0, 5000);
    const status = normalizeStatus(body.status);
    const publishedAt = this.parsePublishedAt(body.publishedAt);
    return { issueNo, title, description, status, publishedAt };
  }

  private async assertPublishReadiness(input: {
    status: JournalIssueStatus;
    pdfName: string | null | undefined;
    articleIds: string[];
  }): Promise<void> {
    if (input.status !== 'published') return;
    if (!input.pdfName) {
      throw new BadRequestException('发布前请上传本期 PDF 文件');
    }
    if (input.articleIds.length === 0) {
      throw new BadRequestException('发布前请至少选择一篇子刊文章');
    }
  }

  private async replaceArticles(issueId: string, articleIds: string[]): Promise<void> {
    await this.db.execute(sql`
      delete from journal_issue_article where issue_id = ${issueId}
    `);
    if (articleIds.length === 0) return;
    await this.db.execute(sql`
      insert into journal_issue_article (issue_id, article_id, sort_order)
      values ${sql.join(
        articleIds.map(
          (articleId, index) =>
            sql`(${issueId}, ${articleId}, ${index})`,
        ),
        sql`, `,
      )}
    `);
  }

  async create(body: SaveJournalIssueRequest): Promise<JournalIssueDetail> {
    const data = this.validatePayload(body);
    const articleIds = this.normalizeArticleIds(body.articleIds);
    await this.assertArticlesExist(articleIds);
    await this.assertPublishReadiness({
      status: data.status,
      pdfName: body.pdfName,
      articleIds,
    });

    const pdfName = body.pdfName?.trim() || null;
    const pdfOriginalName = (body.pdfOriginalName ?? '').trim().slice(0, 255);
    const pdfSize = Number(body.pdfSize ?? 0);

    let issueId: string = randomUUID();
    try {
      const inserted = await this.db.execute(sql`
        insert into journal_issue (
          id, issue_no, title, description, pdf_name, pdf_original_name,
          pdf_size, status, published_at
        ) values (
          ${issueId}, ${data.issueNo}, ${data.title}, ${data.description},
          ${pdfName}, ${pdfOriginalName}, ${Number.isFinite(pdfSize) ? pdfSize : 0},
          ${data.status}, ${data.publishedAt.toISOString()}
        )
        returning id
      `);
      const rows = (Array.isArray(inserted) ? inserted : []) as unknown as Array<{ id: string }>;
      issueId = rows[0]?.id ?? issueId;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('journal_issue_issue_no_key') || message.includes('unique')) {
        throw new BadRequestException('该期号已存在，请更换期号');
      }
      throw error;
    }

    await this.replaceArticles(issueId, articleIds);
    return this.getAdminDetail(issueId);
  }

  async update(id: string, body: SaveJournalIssueRequest): Promise<JournalIssueDetail> {
    const existing = await this.getIssueRow(id);
    const data = this.validatePayload(body);
    const articleIds = this.normalizeArticleIds(body.articleIds);
    await this.assertArticlesExist(articleIds);

    const pdfName =
      body.pdfName === undefined ? existing.pdf_name : body.pdfName?.trim() || null;
    const pdfOriginalName =
      body.pdfOriginalName === undefined
        ? existing.pdf_original_name
        : body.pdfOriginalName.trim().slice(0, 255);
    const pdfSize =
      body.pdfSize === undefined ? existing.pdf_size : Number(body.pdfSize ?? 0);

    await this.assertPublishReadiness({
      status: data.status,
      pdfName,
      articleIds,
    });

    try {
      await this.db.execute(sql`
        update journal_issue set
          issue_no = ${data.issueNo},
          title = ${data.title},
          description = ${data.description},
          pdf_name = ${pdfName},
          pdf_original_name = ${pdfOriginalName},
          pdf_size = ${Number.isFinite(pdfSize) ? pdfSize : 0},
          status = ${data.status},
          published_at = ${data.publishedAt.toISOString()},
          _updated_at = current_timestamp
        where id = ${id}
      `);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes('journal_issue_issue_no_key') || message.includes('unique')) {
        throw new BadRequestException('该期号已存在，请更换期号');
      }
      throw error;
    }

    await this.replaceArticles(id, articleIds);
    return this.getAdminDetail(id);
  }

  async remove(id: string): Promise<{ ok: true }> {
    await this.getIssueRow(id);
    await this.db.execute(sql`delete from journal_issue where id = ${id}`);
    return { ok: true };
  }

  async getStampsByArticleIds(articleIds: string[]): Promise<Map<string, JournalReprintStamp[]>> {
    const map = new Map<string, JournalReprintStamp[]>();
    const ids = Array.from(new Set(articleIds.filter((id) => UUID_RE.test(id))));
    if (ids.length === 0) return map;

    const result = await this.db.execute(sql`
      select
        ja.article_id,
        ji.id as issue_id,
        ji.issue_no,
        ji.title
      from journal_issue_article ja
      join journal_issue ji on ji.id = ja.issue_id
      where ji.status = 'published'
        and ja.article_id in (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})
      order by ji.issue_no desc
    `);
    const rows = (Array.isArray(result) ? result : []) as unknown as Array<{
      article_id: string;
      issue_id: string;
      issue_no: number;
      title: string;
    }>;

    for (const row of rows) {
      const list = map.get(row.article_id) ?? [];
      list.push({
        issueId: row.issue_id,
        issueNo: Number(row.issue_no),
        title: row.title,
      });
      map.set(row.article_id, list);
    }
    return map;
  }
}
