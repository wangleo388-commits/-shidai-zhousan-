import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type {
  ArticleListQuery,
  CreateArticleRequest,
  CreateCommentRequest,
  UpdateArticleRequest,
} from '@shared/api.interface';

export class ArticleListQueryDto implements ArticleListQuery {
  @IsOptional()
  @Transform(({ obj, key, value }) => (obj[key] === '' ? undefined : value))
  @IsUUID('all', { message: '子刊参数不正确' })
  subjournalId?: string;

  @IsOptional()
  @Transform(({ obj, key, value }) => (obj[key] === '' ? undefined : value))
  @IsUUID('all', { message: '笔名参数不正确' })
  penNameId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码格式不正确' })
  @Min(1, { message: '页码需大于 0' })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量格式不正确' })
  @Min(1, { message: '每页数量需大于 0' })
  @Max(50, { message: '每页最多 50 条' })
  pageSize?: number;
}

export class CreateArticleDto implements CreateArticleRequest {
  @IsString({ message: '子刊格式不正确' })
  @IsUUID('all', { message: '请选择要投稿的子刊' })
  subjournalId!: string;

  @IsString({ message: '笔名格式不正确' })
  @IsUUID('all', { message: '请选择署名笔名' })
  penNameId!: string;

  @IsString({ message: '标题格式不正确' })
  @Length(1, 80, { message: '标题需为 1-80 个字符' })
  title!: string;

  @IsString({ message: '栏目格式不正确' })
  @Length(1, 20, { message: '栏目需为 1-20 个字符' })
  category!: string;

  @IsString({ message: '正文格式不正确' })
  @Length(1, 50000, { message: '正文需为 1-50000 个字符' })
  content!: string;

  @IsOptional()
  @IsString({ message: '封面格式不正确' })
  @MaxLength(500, { message: '封面地址最多 500 个字符' })
  coverUrl?: string;
}

export class UpdateArticleDto implements UpdateArticleRequest {
  @IsOptional()
  @IsString({ message: '子刊格式不正确' })
  @IsUUID('all', { message: '请选择要投稿的子刊' })
  subjournalId?: string;

  @IsOptional()
  @IsString({ message: '笔名格式不正确' })
  @IsUUID('all', { message: '请选择署名笔名' })
  penNameId?: string;

  @IsOptional()
  @IsString({ message: '标题格式不正确' })
  @Length(1, 80, { message: '标题需为 1-80 个字符' })
  title?: string;

  @IsOptional()
  @IsString({ message: '栏目格式不正确' })
  @Length(1, 20, { message: '栏目需为 1-20 个字符' })
  category?: string;

  @IsOptional()
  @IsString({ message: '正文格式不正确' })
  @Length(1, 50000, { message: '正文需为 1-50000 个字符' })
  content?: string;

  @IsOptional()
  @IsString({ message: '封面格式不正确' })
  @MaxLength(500, { message: '封面地址最多 500 个字符' })
  coverUrl?: string;
}

export class CreateCommentDto implements CreateCommentRequest {
  @IsString({ message: '评论格式不正确' })
  @Length(1, 500, { message: '评论需为 1-500 个字符' })
  content!: string;

  @IsOptional()
  @Transform(({ obj, key, value }) => (obj[key] === '' ? undefined : value))
  @IsUUID('all', { message: '回复的评论不存在' })
  parentId?: string | null;
}
