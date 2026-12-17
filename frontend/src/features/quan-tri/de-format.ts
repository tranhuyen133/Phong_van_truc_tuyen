import type { BadgeTone } from '@/components/ui/badge';
import type {
  AdminQuestion,
  Difficulty,
  QuestionContent,
  QuestionLanguage,
  QuestionLanguageContent,
  QuestionTest,
  QuestionType,
} from '@/lib/api';

/** Runner nhận tối đa 20 input mỗi lần (khớp backend). */
export const MAX_TESTS = 20;

export const TYPE_LABEL: Record<QuestionType, string> = {
  ALGORITHM: 'Thuật toán',
  DEBUG: 'Sửa lỗi',
  SQL: 'SQL',
  SYSTEM_DESIGN: 'Thiết kế hệ thống',
};

export const DIFFICULTY_LABEL: Record<Difficulty, { label: string; tone: BadgeTone }> = {
  EASY: { label: 'Dễ', tone: 'success' },
  MEDIUM: { label: 'Trung bình', tone: 'accent' },
  HARD: { label: 'Khó', tone: 'error' },
};

export const LANGUAGE_LABEL: Record<QuestionLanguage, string> = { python: 'Python', javascript: 'JavaScript' };
export const QUESTION_LANGUAGES: QuestionLanguage[] = ['python', 'javascript'];

/** Bản nháp trên form: thẻ nhập một ô, cách nhau dấu phẩy. */
export interface QuestionDraft {
  title: string;
  bodyMd: string;
  type: QuestionType;
  difficulty: Difficulty;
  tags: string;
  solutionMd: string;
  trackSlugs: string[];
  levels: string[];
  languages: QuestionLanguageContent[];
  tests: QuestionTest[];
}

export function emptyDraft(): QuestionDraft {
  return {
    title: '',
    bodyMd: '',
    type: 'ALGORITHM',
    difficulty: 'EASY',
    tags: '',
    solutionMd: '',
    trackSlugs: [],
    levels: [],
    languages: [{ language: 'python', starterCode: '', referenceCode: '' }],
    tests: [{ input: '', expectedOutput: '', isHidden: false }],
  };
}

export function draftFrom(q: AdminQuestion): QuestionDraft {
  return {
    title: q.title,
    bodyMd: q.bodyMd,
    type: q.type,
    difficulty: q.difficulty,
    tags: q.tags.join(', '),
    solutionMd: q.solutionMd ?? '',
    trackSlugs: q.trackSlugs,
    levels: q.levels,
    languages: q.languages,
    tests: q.tests,
  };
}

export function toContent(d: QuestionDraft): QuestionContent {
  return {
    title: d.title.trim(),
    bodyMd: d.bodyMd,
    type: d.type,
    difficulty: d.difficulty,
    tags: d.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    solutionMd: d.solutionMd,
    trackSlugs: d.trackSlugs,
    levels: d.levels,
    languages: d.languages,
    tests: d.tests,
  };
}

/** Lỗi đầu tiên trước khi gửi (server vẫn kiểm lại); null khi đủ. */
export function validateDraft(d: QuestionDraft): string | null {
  if (!d.title.trim()) return 'Nhập tiêu đề.';
  if (!d.bodyMd.trim()) return 'Nhập nội dung đề.';
  if (d.trackSlugs.length === 0) return 'Chọn ít nhất một vị trí.';
  if (d.levels.length === 0) return 'Chọn ít nhất một cấp độ.';
  if (d.languages.length === 0) return 'Chọn ít nhất một ngôn ngữ.';
  const noRef = d.languages.find((l) => !l.referenceCode.trim());
  if (noRef) return `Nhập đáp án mẫu cho ${LANGUAGE_LABEL[noRef.language]}.`;
  if (d.tests.length === 0) return 'Cần ít nhất một test.';
  if (d.tests.length > MAX_TESTS) return `Tối đa ${MAX_TESTS} test.`;
  const empty = d.tests.findIndex((t) => !t.expectedOutput);
  if (empty >= 0) return `Test ${empty + 1} chưa có output mong đợi.`;
  if (!d.tests.some((t) => !t.isHidden)) return 'Cần ít nhất một test công khai.';
  return null;
}

export function questionStatus(q: { active: boolean; verifiedAt: string | null }): { label: string; tone: BadgeTone } {
  if (q.active) return { label: 'Đang bật', tone: 'success' };
  // Không dùng màu cam: trùng với độ khó "Trung bình".
  if (!q.verifiedAt) return { label: 'Chưa kiểm', tone: 'primary' };
  return { label: 'Đang tắt', tone: 'neutral' };
}

/** Lý do chưa bật được đề; null khi bật được. */
export function activationBlock(q: { verifiedAt: string | null }, dirty: boolean): string | null {
  if (dirty) return 'Lưu thay đổi trước.';
  if (!q.verifiedAt) return 'Bấm "Chạy thử đáp án" và cho đáp án mẫu qua hết test trước khi bật.';
  return null;
}
