import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';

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
}

export class AnswerDto {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Câu trả lời không được để trống' })
  @MaxLength(4000, { message: 'Câu trả lời tối đa 4.000 ký tự' })
  text: string;
}
