import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const trimEach = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? value.map((v: unknown) => (typeof v === 'string' ? v.trim() : v)) : value;

export const LANGUAGES = ['vi', 'en'] as const;
export const RETENTION_CHOICES = [30, 90, 180] as const;

export class UpdateWorkspaceDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nhập tên tổ chức.' })
  @MaxLength(120)
  name?: string;

  /** Rỗng = không giới hạn tên miền. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().replace(/^@/, '').toLowerCase() : value))
  @ValidateIf((o: UpdateWorkspaceDto) => o.emailDomain !== '')
  @Matches(/^(?=.{3,120}$)([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/, { message: 'Tên miền không hợp lệ, ví dụ: congty.vn' })
  emailDomain?: string;

  @IsOptional()
  @IsIn(LANGUAGES)
  language?: (typeof LANGUAGES)[number];

  @IsOptional()
  @IsIn(RETENTION_CHOICES)
  retentionDays?: (typeof RETENTION_CHOICES)[number];
}

export class InviteMembersDto {
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map((v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : v)) : value,
  )
  @IsArray()
  @ArrayMinSize(1, { message: 'Nhập ít nhất một email.' })
  @ArrayMaxSize(10, { message: 'Mỗi lần mời tối đa 10 email.' })
  @IsEmail({}, { each: true, message: 'Có email không hợp lệ.' })
  @MaxLength(255, { each: true })
  emails!: string[];
}

export class ScorecardCriterionDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nhập tên tiêu chí.' })
  @MaxLength(80)
  name!: string;

  @IsBoolean()
  required!: boolean;

  /** Mô tả mức 1 đến 4. */
  @Transform(trimEach)
  @IsArray()
  @ArrayMinSize(4, { message: 'Cần đủ mô tả 4 mức.' })
  @ArrayMaxSize(4, { message: 'Cần đủ mô tả 4 mức.' })
  @IsString({ each: true })
  @IsNotEmpty({ each: true, message: 'Cần đủ mô tả 4 mức.' })
  @MaxLength(300, { each: true })
  levels!: string[];
}

export class ScorecardTemplateDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Nhập tên mẫu.' })
  @MaxLength(80)
  name!: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Cần ít nhất một tiêu chí.' })
  @ArrayMaxSize(10, { message: 'Mỗi mẫu tối đa 10 tiêu chí.' })
  @ValidateNested({ each: true })
  @Type(() => ScorecardCriterionDto)
  criteria!: ScorecardCriterionDto[];
}
