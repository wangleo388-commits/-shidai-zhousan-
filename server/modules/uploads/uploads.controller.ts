import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'fs';
import { extname, join, normalize } from 'path';

import { PG_DATABASE, type PostgresJsDatabase } from '../../database/drizzle';
import { AdminGuard } from '../auth/auth.guard';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const SAFE_NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,180}$/;

interface HttpResponseLike {
  setHeader(name: string, value: string | number): void;
  status(code: number): HttpResponseLike;
  send(body: Buffer): void;
  sendFile(filePath: string): void;
}

/** 避免依赖全局 Express.Multer 命名空间（@types/multer 未挂全局时也能编过） */
interface MulterFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export const UPLOAD_DIR = join(process.cwd(), 'uploads');

function ensureUploadDir(): void {
  if (!existsSync(UPLOAD_DIR)) {
    mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function isSafeFileName(name: string): boolean {
  return SAFE_NAME_RE.test(name) && !name.includes('..');
}

export interface UploadResult {
  bucket_id: string;
  file_path: string;
  download_url: string;
  file_name: string;
  size_bytes: number;
  mime_type: string;
}

/**
 * 上传图片同时写入本地磁盘缓存与 PostgreSQL（uploaded_file 表）。
 * 容器换镜像 / 重启 / 定时扩缩容重建 Pod 后，磁盘文件即使丢失，
 * 也会由下方 /uploads/:fileName 控制器自动从数据库恢复。
 */
@Controller('api/uploads')
@UseGuards(AdminGuard)
export class UploadsController {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @UploadedFile() file: MulterFile | undefined,
  ): Promise<UploadResult> {
    if (!file) {
      throw new BadRequestException('没有收到文件');
    }
    if (!ALLOWED_MIME.includes(file.mimetype)) {
      throw new BadRequestException('仅支持 JPG / PNG / WebP 格式');
    }
    if (file.size > MAX_BYTES) {
      throw new BadRequestException('文件超过 5MB 上限');
    }

    ensureUploadDir();
    const rawExt = extname(file.originalname).toLowerCase();
    const ext = /^\.(jpg|jpeg|png|webp)$/.test(rawExt) ? rawExt : '.bin';
    const fileName = `${randomUUID()}${ext}`;

    // 先落数据库（持久存储），再写磁盘缓存，确保接口成功即已永久保存
    await this.db.execute(sql`
      insert into uploaded_file (name, mime_type, data)
      values (${fileName}, ${file.mimetype}, ${file.buffer})
      on conflict (name) do update
      set mime_type = excluded.mime_type, data = excluded.data
    `);

    writeFileSync(join(UPLOAD_DIR, fileName), file.buffer);

    const publicPath = `/uploads/${fileName}`;
    return {
      bucket_id: 'local',
      file_path: publicPath,
      download_url: publicPath,
      file_name: file.originalname,
      size_bytes: file.size,
      mime_type: file.mimetype,
    };
  }

  @Delete()
  async remove(@Body() body: { paths?: string[] }): Promise<{ removed: number }> {
    const paths = Array.isArray(body?.paths) ? body.paths : [];
    let removed = 0;
    for (const raw of paths) {
      if (typeof raw !== 'string' || !raw.startsWith('/uploads/')) continue;
      const fileName = raw.slice('/uploads/'.length);
      if (!isSafeFileName(fileName)) continue;
      const target = normalize(join(UPLOAD_DIR, fileName));
      if (!target.startsWith(UPLOAD_DIR)) continue;
      if (existsSync(target)) {
        unlinkSync(target);
        removed += 1;
      }
      await this.db
        .execute(sql`delete from uploaded_file where name = ${fileName}`)
        .catch(() => undefined);
    }
    return { removed };
  }
}

/**
 * 公开读取上传图片：
 * main.ts 已先用 express 静态目录托管磁盘文件（命中时直接返回，不走这里）；
 * 磁盘不存在时进入本控制器，从 PostgreSQL 读出二进制并回填磁盘缓存。
 */
@Controller('uploads')
export class UploadsServeController {
  constructor(
    @Inject(PG_DATABASE) private readonly db: PostgresJsDatabase,
  ) {}

  @Get(':fileName')
  async serve(
    @Param('fileName') fileName: string,
    @Res() res: HttpResponseLike,
  ): Promise<void> {
    if (!isSafeFileName(fileName)) {
      throw new NotFoundException('文件不存在');
    }

    ensureUploadDir();
    const target = join(UPLOAD_DIR, fileName);
    if (existsSync(target)) {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(target);
      return;
    }

    const rows = (await this.db.execute(
      sql`select mime_type, data from uploaded_file where name = ${fileName} limit 1`,
    )) as unknown as Array<{ mime_type: string; data: unknown }>;

    const row = Array.isArray(rows) ? rows[0] : undefined;
    if (!row) {
      throw new NotFoundException('文件不存在');
    }

    const raw = row.data;
    const buf = Buffer.isBuffer(raw)
      ? raw
      : raw instanceof Uint8Array
        ? Buffer.from(raw)
        : Buffer.from(String(raw), 'base64');

    try {
      writeFileSync(target, buf);
    } catch {
      // 磁盘只读等情况下直接返回数据库内容即可
    }

    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Content-Length', String(buf.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.status(200).send(buf);
  }
}
