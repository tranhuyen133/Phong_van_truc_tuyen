/**
 * FR-41: khuôn kết quả thư xin việc và tùy chọn (hàm thuần). specs/thu-xin-viec.
 * Thư không được lưu: chỉ trả về một lần.
 */

export const COVER_LANGUAGES = ['vi', 'en'] as const;
export const COVER_TONES = ['FORMAL', 'FRIENDLY', 'CONCISE'] as const;
export const COVER_LENGTHS = ['SHORT', 'MEDIUM', 'LONG'] as const;
export type CoverLanguage = (typeof COVER_LANGUAGES)[number];
export type CoverTone = (typeof COVER_TONES)[number];
export type CoverLength = (typeof COVER_LENGTHS)[number];

export interface CoverLetterOptions {
  language: CoverLanguage;
  tone: CoverTone;
  length: CoverLength;
}

/** Số từ gần đúng cho từng độ dài (Stitch màn 20). */
export const LENGTH_WORDS: Record<CoverLength, number> = { SHORT: 150, MEDIUM: 250, LONG: 380 };
export const MAX_LETTER = 6000;

export const COVER_LETTER_SCHEMA = {
  type: 'object',
  properties: { letter: { type: 'string' } },
  required: ['letter'],
  additionalProperties: false,
} as const;

/** Kết quả AI → thư. Sai khuôn, rỗng hoặc quá dài → null để AiService thử lại. */
export function normalizeLetter(json: unknown): string | null {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return null;
  const letter = (json as Record<string, unknown>).letter;
  if (typeof letter !== 'string') return null;
  const t = letter.trim();
  return t.length >= 1 && t.length <= MAX_LETTER ? t : null;
}
