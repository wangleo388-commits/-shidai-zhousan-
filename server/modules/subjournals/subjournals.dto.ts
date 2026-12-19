import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import type {
  AdminUpdateSubjournalRequest,
  CreateSubjournalRequest,
  ReviewRequest,
} from '@shared/api.interface';

export class CreateSubjournalDto implements CreateSubjournalRequest {
  @IsString({ message: '子刊名称格式不正确' })
  @Length(1, 30, { message: '子刊名称需为 1-30 个字符' })
  name!: string;

  @IsString({ message: '简介格式不正确' })
  @Length(1, 60, { message: '一句话简介需为 1-60 个字符' })
  tagline!: string;

  @Type(() => Array)
  @IsArray({ message: '主编列表格式不正确' })
  @IsUUID('all', { each: true, message: '主编笔名格式不正确' })
  editorPenNameIds!: string[];
}

export class AdminUpdateSubjournalDto implements AdminUpdateSubjournalRequest {
  @IsOptional()
  @IsString({ message: '子刊名称格式不正确' })
  @Length(1, 30, { message: '子刊名称需为 1-30 个字符' })
  name?: string;

  @IsOptional()
  @IsString({ message: '简介格式不正确' })
  @Length(1, 80, { message: '简介需为 1-80 个字符' })
  tagline?: string;

  @IsOptional()
  @IsString({ message: '封面格式不正确' })
  @MaxLength(500, { message: '封面地址最多 500 个字符' })
  coverUrl?: string;

  @IsOptional()
  @IsBoolean({ message: '启用状态格式不正确' })
  isActive?: boolean;
}

export class ReviewDto implements ReviewRequest {
  @IsBoolean({ message: '审核结果格式不正确' })
  approve!: boolean;

  @IsOptional()
  @IsString({ message: '驳回理由格式不正确' })
  @MaxLength(200, { message: '驳回理由最多 200 个字符' })
  rejectReason?: string;
}
