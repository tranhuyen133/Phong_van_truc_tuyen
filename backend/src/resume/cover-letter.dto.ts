import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { COVER_LANGUAGES, COVER_LENGTHS, COVER_TONES, type CoverLanguage, type CoverLength, type CoverTone } from './cover-letter.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** FR-41: JD bắt buộc; ngôn ngữ, giọng văn, độ dài của thư. */
export class CreateCoverLetterDto {
  @Transform(trim)
  @IsString({ message: 'Dán mô tả công việc (JD)' })
  @MinLength(1, { message: 'Dán mô tả công việc (JD)' })
  @MaxLength(5000, { message: 'Mô tả công việc tối đa 5.000 ký tự' })
  jdText!: string;

  @IsIn(COVER_LANGUAGES, { message: 'Ngôn ngữ không hợp lệ' })
  language!: CoverLanguage;

  @IsIn(COVER_TONES, { message: 'Giọng văn không hợp lệ' })
  tone!: CoverTone;

  @IsIn(COVER_LENGTHS, { message: 'Độ dài không hợp lệ' })
  length!: CoverLength;
}
