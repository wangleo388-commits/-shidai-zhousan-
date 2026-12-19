import { IsOptional, IsString, IsUUID, Length } from 'class-validator';
import type {
  CreatePenNameRequest,
  DeletePenNameRequest,
  UpdatePenNameRequest,
} from '@shared/api.interface';

export class CreatePenNameDto implements CreatePenNameRequest {
  @IsString({ message: '笔名格式不正确' })
  @Length(1, 20, { message: '笔名需为 1-20 个字符' })
  name!: string;
}

export class UpdatePenNameDto implements UpdatePenNameRequest {
  @IsString({ message: '笔名格式不正确' })
  @Length(1, 20, { message: '笔名需为 1-20 个字符' })
  name!: string;
}

export class DeletePenNameDto implements DeletePenNameRequest {
  @IsOptional()
  @IsString({ message: '迁移目标格式不正确' })
  @IsUUID('all', { message: '迁移目标格式不正确' })
  migrateToPenNameId?: string;
}
