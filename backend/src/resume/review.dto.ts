import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** FR-40: JD tùy chọn cho lần góp ý (chuỗi rỗng sau khi cắt khoảng trắng coi như không có). */
export class CreateReviewDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000, { message: 'Mô tả công việc tối đa 5.000 ký tự' })
  jdText?: string;

  /** Spec cv-day-du: chấm theo JD đã lưu; có thì dùng thay `jdText`. */
  @IsOptional()
  @IsUUID(undefined, { message: 'Mô tả công việc không hợp lệ' })
  savedJobId?: string;
}
