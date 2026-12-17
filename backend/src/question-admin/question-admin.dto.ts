import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Difficulty, QuestionType } from '@prisma/client';
import { LEVELS } from '../track-admin/track-admin.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Ngôn ngữ runner chạy được (spec vong-code). */
export const QUESTION_LANGUAGES = ['python', 'javascript'] as const;
/** Runner nhận tối đa 20 input mỗi lần. */
export const MAX_TESTS = 20;

export class QuestionLanguageDto {
  @IsIn(QUESTION_LANGUAGES, { message: 'Ngôn ngữ chỉ có python hoặc javascript' })
  language!: (typeof QUESTION_LANGUAGES)[number];

  @IsString()
  @MaxLength(20_000)
  starterCode!: string;

  @IsString()
  @MinLength(1, { message: 'Nhập đáp án mẫu cho mỗi ngôn ngữ' })
  @MaxLength(20_000)
  referenceCode!: string;
}

export class QuestionTestDto {
  @IsString()
  @MaxLength(10_000)
  input!: string;

  @IsString()
  @MinLength(1, { message: 'Nhập output mong đợi cho mỗi test' })
  @MaxLength(10_000)
  expectedOutput!: string;

  @IsBoolean()
  isHidden!: boolean;
}

/** Nội dung đầy đủ của một đề (POST tạo, PUT thay toàn bộ). */
export class QuestionContentDto {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Nhập tiêu đề' })
  @MaxLength(200)
  title!: string;

  @IsString()
  @MinLength(1, { message: 'Nhập nội dung đề' })
  @MaxLength(20_000)
  bodyMd!: string;

  @IsEnum(QuestionType)
  type!: QuestionType;

  @IsEnum(Difficulty)
  difficulty!: Difficulty;

  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  tags!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(5_000)
  solutionMd?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Chọn ít nhất một vị trí' })
  @ArrayMaxSize(50)
  @IsString({ each: true })
  trackSlugs!: string[];

  @IsArray()
  @ArrayMinSize(1, { message: 'Chọn ít nhất một cấp độ' })
  @ArrayMaxSize(LEVELS.length)
  @IsIn(LEVELS, { each: true, message: 'Cấp độ không hợp lệ' })
  levels!: string[];

  @IsArray()
  @ArrayMinSize(1, { message: 'Cần ít nhất một ngôn ngữ' })
  @ArrayMaxSize(QUESTION_LANGUAGES.length)
  @ValidateNested({ each: true })
  @Type(() => QuestionLanguageDto)
  languages!: QuestionLanguageDto[];

  @IsArray()
  @ArrayMinSize(1, { message: 'Cần ít nhất một test' })
  @ArrayMaxSize(MAX_TESTS, { message: `Tối đa ${MAX_TESTS} test (giới hạn máy chấm)` })
  @ValidateNested({ each: true })
  @Type(() => QuestionTestDto)
  tests!: QuestionTestDto[];
}

export class QuestionListQueryDto {
  @IsOptional()
  @IsEnum(QuestionType)
  type?: QuestionType;

  @IsOptional()
  @IsEnum(Difficulty)
  difficulty?: Difficulty;
}

export class QuestionActiveDto {
  @IsBoolean()
  active!: boolean;
}
