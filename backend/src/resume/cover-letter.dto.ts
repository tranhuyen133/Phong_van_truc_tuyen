import { Transform } from 'class-transformer';
import { IsIn, IsString, MaxLength, MinLength } from 'class-validator';
import { COVER_LANGUAGES, COVER_LENGTHS, COVER_TONES, type CoverLanguage, type CoverLength, type CoverTone } from './cover-letter.js';
import { MAX_PARAGRAPH } from './cover-paragraph.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Phần chung của viết thư và viết lại một đoạn: JD bắt buộc, ngôn ngữ, giọng văn. */
class LetterDto {
  @Transform(trim)
  @IsString({ message: 'Dán mô tả công việc (JD)' })
  @MinLength(1, { message: 'Dán mô tả công việc (JD)' })
  @MaxLength(5000, { message: 'Mô tả công việc tối đa 5.000 ký tự' })
  jdText!: string;

  @IsIn(COVER_LANGUAGES, { message: 'Ngôn ngữ không hợp lệ' })
  language!: CoverLanguage;

  @IsIn(COVER_TONES, { message: 'Giọng văn không hợp lệ' })
  tone!: CoverTone;
}

/** Spec cv-day-du, mục 17: viết lại một đoạn của thư đang sửa. */
export class RewriteParagraphDto extends LetterDto {
  @Transform(trim)
  @IsString({ message: 'Chọn một đoạn thư' })
  @MinLength(1, { message: 'Đoạn thư đang trống' })
  @MaxLength(MAX_PARAGRAPH, { message: 'Đoạn thư tối đa 2.000 ký tự' })
  paragraph!: string;
}

/** FR-41: thêm độ dài của thư. */
export class CreateCoverLetterDto extends LetterDto {
  @IsIn(COVER_LENGTHS, { message: 'Độ dài không hợp lệ' })
  length!: CoverLength;
}
