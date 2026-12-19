import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, unlinkSync, writeFileSync } from 'fs';
import { extname, join, normalize } from 'path';

import { AdminGuard } from '../auth/auth.guard';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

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

export interface UploadResult {
  bucket_id: string;
  file_path: string;
  download_url: string;
  file_name: string;
  size_bytes: number;
  mime_type: string;
}

/**
 * 本地上传：不再依赖平台对象存储。
 * 文件落在 uploads/ 目录，由 main.ts 以 /uploads 静态托管。
 * 要换成腾讯云 COS，只需要替换本控制器的落盘实现。
 */
@Controller('api/uploads')
@UseGuards(AdminGuard)
export class UploadsController {
  @Post()
  @UseInterceptors(FileInterceptor('file'))
  upload(@UploadedFile() file: MulterFile | undefined): UploadResult {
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
    const ext = extname(file.originalname) || '.bin';
    const fileName = `${randomUUID()}${ext}`;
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
  remove(@Body() body: { paths?: string[] }): { removed: number } {
    const paths = Array.isArray(body?.paths) ? body.paths : [];
    let removed = 0;
    for (const raw of paths) {
      if (typeof raw !== 'string' || !raw.startsWith('/uploads/')) continue;
      const target = normalize(join(process.cwd(), raw.replace(/^\//, '')));
      if (!target.startsWith(UPLOAD_DIR)) continue;
      if (existsSync(target)) {
        unlinkSync(target);
        removed += 1;
      }
    }
    return { removed };
  }
}
