import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateSessionDto {
  @IsUUID()
  trackId: string;

  @IsString()
  @MaxLength(20)
  level: string;

  @IsIn(['vi', 'en'])
  language: 'vi' | 'en';

  @IsInt()
  @Min(3, { message: 'Số câu hỏi chính từ 3 đến 8' })
  @Max(8, { message: 'Số câu hỏi chính từ 3 đến 8' })
  mainQuestionCount: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(8000, { message: 'Mô tả công việc tối đa 8.000 ký tự' })
  jdText?: string;

  /** FR-39: CV đã lưu dùng cho buổi (tùy chọn); chỉ buổi hỏi đáp. */
  @IsOptional()
  @IsUUID('all', { message: 'Mã CV không hợp lệ' })
  resumeId?: string;

  /** Spec vong-code: không gửi = buổi hỏi đáp. */
  @IsOptional()
  @IsIn(['VERBAL', 'CODE'], { message: 'Loại buổi không hợp lệ' })
  mode?: 'VERBAL' | 'CODE';

  /** Bắt buộc khi mode = CODE. */
  @ValidateIf((o: CreateSessionDto) => o.mode === 'CODE')
  @IsIn(['python', 'javascript'], { message: 'Ngôn ngữ lập trình chỉ có Python hoặc JavaScript' })
  codeLanguage?: 'python' | 'javascript';
}

export class AnswerDto {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Câu trả lời không được để trống' })
  @MaxLength(4000, { message: 'Câu trả lời tối đa 4.000 ký tự' })
  text: string;
}

/** Code gửi đi chạy thử hoặc nộp (spec vong-code: tối đa 20.000 ký tự). */
export class CodeDto {
  @IsString()
  @MinLength(1, { message: 'Code không được để trống' })
  @MaxLength(20_000, { message: 'Code tối đa 20.000 ký tự' })
  code: string;
}
