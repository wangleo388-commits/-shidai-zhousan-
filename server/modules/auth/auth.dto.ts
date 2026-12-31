import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import {
  ACCOUNT_TYPES,
  THEMES,
  type ChangePasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type ResubmitRequest,
  type UpdateProfileRequest,
  type UpdateThemeRequest,
} from '@shared/api.interface';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class RegisterDto implements RegisterRequest {
  @IsString({ message: '用户名格式不正确' })
  @Matches(/^[a-zA-Z0-9_]{3,20}$/, {
    message: '用户名需为 3-20 位字母、数字或下划线',
  })
  username!: string;

  @IsString({ message: '显示名格式不正确' })
  @Length(1, 20, { message: '显示名需为 1-20 个字符' })
  nickname!: string;

  @IsString({ message: '密码格式不正确' })
  @Length(6, 32, { message: '密码需为 6-32 位' })
  password!: string;

  @IsString({ message: '邀请码格式不正确' })
  @Length(1, 50, { message: '请填写邀请码' })
  inviteCode!: string;

  @IsString({ message: '账户类型格式不正确' })
  @IsIn(ACCOUNT_TYPES, { message: '账户类型不正确' })
  accountType!: 'browse' | 'creator';

  @IsOptional()
  @Transform(trim)
  @IsString({ message: '邮箱格式不正确' })
  @Length(0, 120, { message: '邮箱最多 120 个字符' })
  email?: string;
}

export class ResubmitDto implements ResubmitRequest {
  @IsString({ message: '用户名格式不正确' })
  username!: string;

  @IsString({ message: '密码格式不正确' })
  @Length(6, 32, { message: '密码需为 6-32 位' })
  password!: string;

  @IsString({ message: '显示名格式不正确' })
  @Length(1, 20, { message: '显示名需为 1-20 个字符' })
  nickname!: string;

  @IsString({ message: '账户类型格式不正确' })
  @IsIn(ACCOUNT_TYPES, { message: '账户类型不正确' })
  accountType!: 'browse' | 'creator';

  @IsOptional()
  @Transform(trim)
  @IsString({ message: '邮箱格式不正确' })
  @Length(0, 120, { message: '邮箱最多 120 个字符' })
  email?: string;
}

export class LoginDto implements LoginRequest {
  @IsString({ message: '用户名格式不正确' })
  username!: string;

  @IsString({ message: '密码格式不正确' })
  password!: string;
}

export class UpdateProfileDto implements UpdateProfileRequest {
  @IsOptional()
  @Transform(trim)
  @IsString({ message: '显示名格式不正确' })
  @Length(1, 20, { message: '显示名需为 1-20 个字符' })
  nickname?: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: '邮箱格式不正确' })
  @Length(0, 120, { message: '邮箱最多 120 个字符' })
  email?: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: '联系方式格式不正确' })
  @Length(0, 120, { message: '联系方式最多 120 个字符' })
  contactInfo?: string;

  @IsOptional()
  @IsBoolean({ message: '邮箱显示设置不正确' })
  showEmail?: boolean;

  @IsOptional()
  @IsBoolean({ message: '联系方式显示设置不正确' })
  showContact?: boolean;
}

export class ChangePasswordDto implements ChangePasswordRequest {
  @IsString({ message: '原密码格式不正确' })
  @Length(1, 64, { message: '请输入原密码' })
  oldPassword!: string;

  @IsString({ message: '新密码格式不正确' })
  @Length(6, 32, { message: '新密码需为 6-32 位' })
  newPassword!: string;
}

export class UpdateThemeDto implements UpdateThemeRequest {
  @IsString({ message: '主题格式不正确' })
  @IsIn(THEMES, { message: '主题类型不正确' })
  theme!: 'default' | 'winter' | 'christmas' | 'newyear';
}
