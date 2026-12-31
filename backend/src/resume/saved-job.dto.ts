import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Spec cv-day-du: thêm hoặc sửa một JD đã lưu (sửa gửi đủ các ô như thêm). */
export class SaveJobDto {
  @Transform(trim)
  @IsString()
  @Length(1, 120, { message: 'Tên vị trí cần 1–120 ký tự' })
  title!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(120, { message: 'Tên công ty tối đa 120 ký tự' })
  company?: string;

  @Transform(trim)
  @IsString()
  @Length(1, 5000, { message: 'Mô tả công việc cần 1–5.000 ký tự' })
  jdText!: string;
}
