import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type {
  CreatePollRequest,
  ReviewPollRequestRequest,
  UpdatePollRequest,
  VotePollRequest,
} from '@shared/api.interface';

export class VotePollDto implements VotePollRequest {
  @IsArray({ message: '请选择投票选项' })
  @ArrayMinSize(1, { message: '请至少选择一个选项' })
  @ArrayMaxSize(200, { message: '选项数量超出限制' })
  @IsString({ each: true, message: '选项格式不正确' })
  optionIds!: string[];
}

export class CreatePollDto implements CreatePollRequest {
  @IsString({ message: '投票标题格式不正确' })
  @Length(1, 120, { message: '投票标题需为 1-120 个字符' })
  title!: string;

  @IsOptional()
  @IsString({ message: '投票说明格式不正确' })
  @MaxLength(1000, { message: '投票说明最多 1000 个字符' })
  description?: string;

  @IsArray({ message: '请填写投票选项' })
  @ArrayMinSize(2, { message: '至少需要 2 个选项' })
  @ArrayMaxSize(200, { message: '最多 200 个选项' })
  @IsString({ each: true, message: '选项格式不正确' })
  options!: string[];

  @IsOptional()
  @IsBoolean({ message: '是否多选格式不正确' })
  multiple?: boolean;

  @IsOptional()
  @IsInt({ message: '最多可选数量需为整数' })
  @Min(1, { message: '最多可选数量至少为 1' })
  @Max(200, { message: '最多可选数量最多为 200' })
  maxChoices?: number;

  @IsOptional()
  @IsString({ message: '截止时间格式不正确' })
  closesAt?: string | null;
}

export class SubmitPollRequestDto implements CreatePollRequest {
  @IsString({ message: '投票标题格式不正确' })
  @Length(1, 120, { message: '投票标题需为 1-120 个字符' })
  title!: string;

  @IsOptional()
  @IsString({ message: '投票说明格式不正确' })
  @MaxLength(1000, { message: '投票说明最多 1000 个字符' })
  description?: string;

  @IsArray({ message: '请填写投票选项' })
  @ArrayMinSize(2, { message: '至少需要 2 个选项' })
  @ArrayMaxSize(200, { message: '最多 200 个选项' })
  @IsString({ each: true, message: '选项格式不正确' })
  options!: string[];

  @IsOptional()
  @IsBoolean({ message: '是否多选格式不正确' })
  multiple?: boolean;

  @IsOptional()
  @IsString({ message: '截止时间格式不正确' })
  closesAt?: string | null;
}

export class UpdatePollDto implements UpdatePollRequest {
  @IsOptional()
  @IsIn(['ongoing', 'closed'], { message: '投票状态不正确' })
  status?: 'ongoing' | 'closed';

  @IsOptional()
  @IsString({ message: '投票标题格式不正确' })
  @Length(1, 120, { message: '投票标题需为 1-120 个字符' })
  title?: string;

  @IsOptional()
  @IsString({ message: '投票说明格式不正确' })
  @MaxLength(1000, { message: '投票说明最多 1000 个字符' })
  description?: string;

  @IsOptional()
  @IsString({ message: '截止时间格式不正确' })
  closesAt?: string | null;
}

export class ReviewPollRequestDto implements ReviewPollRequestRequest {
  @IsBoolean({ message: '审核结果格式不正确' })
  approve!: boolean;

  @IsOptional()
  @IsString({ message: '审核备注格式不正确' })
  @MaxLength(200, { message: '审核备注最多 200 个字符' })
  note?: string;
}
