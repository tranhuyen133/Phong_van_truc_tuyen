import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
export const LEVELS = ['intern', 'fresher', 'junior', 'middle', 'senior'] as const;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SLUG_MSG = 'Chỉ dùng chữ thường không dấu, số và gạch ngang';
export const MAX_BRIEF = 2000;
/** Cắt khoảng trắng hai đầu; còn trống thì coi như xóa hướng dẫn (null). */
const briefValue = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() || null : value);

class TrackNames {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Nhập tên tiếng Việt' })
  @MaxLength(120)
  nameVi!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Nhập tên tiếng Anh' })
  @MaxLength(120)
  nameEn!: string;
}

export class CreateTrackDto extends TrackNames {
  @IsString()
  @MaxLength(40)
  @Matches(SLUG, { message: `Ngành: ${SLUG_MSG}` })
  industry!: string;

  @IsString()
  @MaxLength(60)
  @Matches(SLUG, { message: `Mã vị trí: ${SLUG_MSG}` })
  slug!: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Chọn ít nhất một cấp độ' })
  @ArrayMaxSize(LEVELS.length)
  @IsIn(LEVELS, { each: true, message: 'Cấp độ không hợp lệ' })
  levels!: string[];

  /** FR-48: hướng dẫn riêng cho người phỏng vấn AI; chuỗi trống hoặc null = không dùng. */
  @IsOptional()
  @Transform(briefValue)
  @IsString({ message: 'Hướng dẫn phải là chữ' })
  @MaxLength(MAX_BRIEF, { message: `Hướng dẫn tối đa ${MAX_BRIEF} ký tự` })
  interviewerBrief?: string | null;
}

/** Không có `industry`, `slug`: gửi lên thì ValidationPipe trả 400 (forbidNonWhitelisted). */
export class UpdateTrackDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nameVi?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nameEn?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: 'Chọn ít nhất một cấp độ' })
  @ArrayMaxSize(LEVELS.length)
  @IsIn(LEVELS, { each: true, message: 'Cấp độ không hợp lệ' })
  levels?: string[];

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  /** FR-48: hướng dẫn riêng cho người phỏng vấn AI; chuỗi trống hoặc null = không dùng. */
  @IsOptional()
  @Transform(briefValue)
  @IsString({ message: 'Hướng dẫn phải là chữ' })
  @MaxLength(MAX_BRIEF, { message: `Hướng dẫn tối đa ${MAX_BRIEF} ký tự` })
  interviewerBrief?: string | null;
}

class CriterionTexts {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Nhập tên tiếng Việt' })
  @MaxLength(120)
  nameVi!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Nhập tên tiếng Anh' })
  @MaxLength(120)
  nameEn!: string;

  /** Đi vào prompt chấm: giới hạn để không phình token. */
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Nhập mô tả' })
  @MaxLength(1000)
  description!: string;
}

export class CreateCriterionDto extends CriterionTexts {
  @IsString()
  @MaxLength(60)
  @Matches(/^[a-z0-9_]+$/, { message: 'Mã tiêu chí chỉ dùng chữ thường không dấu, số và gạch dưới' })
  key!: string;

  @IsIn(['ALL', 'VERBAL', 'VOICE', 'CODE'])
  appliesTo!: 'ALL' | 'VERBAL' | 'VOICE' | 'CODE';

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

/** Không có `key`, `appliesTo`: gửi lên → 400. */
export class UpdateCriterionDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nameVi?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nameEn?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class ReorderCriteriaDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsUUID('all', { each: true })
  ids!: string[];
}
