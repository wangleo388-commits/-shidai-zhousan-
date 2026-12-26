import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

const APPLY_ROLES = ['participant', 'creator', 'admin'] as const;

export class CreateActivitySignupDto {
  @IsOptional()
  @IsIn(APPLY_ROLES)
  applyRole?: (typeof APPLY_ROLES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
