import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDefined,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** Một dòng chữ: gộp mọi khoảng trắng và xuống dòng thành một dấu cách. */
const oneLine = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value);
const oneLineEach = ({ value }: { value: unknown }) =>
  Array.isArray(value) ? value.map((v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : v)) : value;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
/** Bỏ qua kiểm tra khi không gửi trường; gửi null vẫn là lỗi. */
const given = (key: string) => (o: object) => (o as Record<string, unknown>)[key] !== undefined;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const DURATIONS = [30, 45, 60, 90] as const;
export const MAX_QUESTIONS = 10;

class CandidateIdentityDto {
  @Transform(oneLine)
  @IsString()
  @IsNotEmpty({ message: 'Nhập họ tên ứng viên.' })
  @MaxLength(120)
  name!: string;

  @Transform(lower)
  @IsEmail({}, { message: 'Email ứng viên không hợp lệ.' })
  @MaxLength(255)
  email!: string;
}

export class CreateCandidateDto extends CandidateIdentityDto {
  @Transform(oneLine)
  @IsString()
  @IsNotEmpty({ message: 'Nhập vị trí ứng tuyển.' })
  @MaxLength(120)
  position!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  yearsExperience?: number | null;

  @ValidateIf(given('skills'))
  @Transform(oneLineEach)
  @IsArray()
  @ArrayMaxSize(20, { message: 'Tối đa 20 kỹ năng.' })
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(40, { each: true, message: 'Mỗi kỹ năng tối đa 40 ký tự.' })
  skills?: string[];

  /** Rỗng = xóa ghi chú. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  note?: string;
}

/** Chỉ gửi trường muốn sửa; luật của từng trường như lúc tạo. */
export class UpdateCandidateDto extends CreateCandidateDto {}
for (const key of ['name', 'email', 'position']) ValidateIf(given(key))(UpdateCandidateDto.prototype, key);

export class CandidateQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  q?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  position?: string;

  @IsOptional()
  @Matches(DAY)
  from?: string;

  @IsOptional()
  @Matches(DAY)
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000)
  page?: number;
}

export class CreateInterviewDto {
  @Transform(oneLine)
  @IsString()
  @IsNotEmpty({ message: 'Nhập tiêu đề buổi.' })
  @MaxLength(160)
  title!: string;

  @Transform(oneLine)
  @IsString()
  @IsNotEmpty({ message: 'Nhập vị trí ứng tuyển.' })
  @MaxLength(120)
  position!: string;

  /** ISO kèm múi giờ, để không phải đoán giờ của ai. */
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/, { message: 'Giờ bắt đầu không hợp lệ.' })
  startsAt!: string;

  @IsIn(DURATIONS)
  durationMin!: (typeof DURATIONS)[number];

  @Transform(trim)
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Link họp phải bắt đầu bằng https://' })
  @MaxLength(500)
  meetingUrl!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  note?: string;

  @IsUUID()
  scorecardTemplateId!: string;

  @IsDefined()
  @ValidateNested()
  @Type(() => CandidateIdentityDto)
  candidate!: CandidateIdentityDto;

  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  interviewerIds!: string[];

  @IsArray()
  @ArrayMaxSize(50)
  @IsUUID(undefined, { each: true })
  observerIds!: string[];

  /** Theo thứ tự hỏi. */
  @IsArray()
  @ArrayMaxSize(MAX_QUESTIONS, { message: `Mỗi buổi tối đa ${MAX_QUESTIONS} đề.` })
  @ArrayUnique({ message: 'Có đề bị chọn hai lần.' })
  @IsUUID(undefined, { each: true })
  questionIds!: string[];
}

export class InterviewQueryDto {
  @Matches(DAY)
  from!: string;

  @Matches(DAY)
  to!: string;

  @IsOptional()
  @IsUUID()
  userId?: string;
}

export class RespondInviteDto {
  @IsIn(['ACCEPTED', 'DECLINED'])
  answer!: 'ACCEPTED' | 'DECLINED';
}
