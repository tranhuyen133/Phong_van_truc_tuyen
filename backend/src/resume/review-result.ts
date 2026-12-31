/**
 * FR-40: khuôn kết quả góp ý CV và bộ lọc (hàm thuần). specs/gop-y-cv.
 * Chỉ giữ góp ý trích câu có thật trong CV. Điểm 1–4 và yêu cầu JD (specs/cv-day-du, GĐ 2) kiểm ở cv-score.ts.
 */

import {
  normalizeCriteria,
  normalizeRequirements,
  SCORE_PROPERTIES,
  type AiCriterion,
  type CriterionScore,
  type Requirement,
} from './cv-score.js';

export const REVIEW_CATEGORIES = ['VAGUE', 'TYPO', 'MISSING_METRIC', 'JD_MISMATCH'] as const;
export type ReviewCategory = (typeof REVIEW_CATEGORIES)[number];

export const MAX_REVIEW_ITEMS = 20;
const MAX_QUOTE = 300;
const MAX_TEXT = 400;
const MAX_SUMMARY = 400;

export interface ReviewItem {
  category: ReviewCategory;
  quote: string;
  problem: string;
  suggestion: string;
}

export interface ReviewResult {
  summary: string;
  items: ReviewItem[];
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function search(text: string, quote: string): string | null {
  const words = quote.split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const match = new RegExp(words.map(escapeRegex).join('\\s+'), 'u').exec(text);
  return match ? match[0] : null;
}

/**
 * Đoạn trong CV khớp câu trích (bỏ qua khác biệt khoảng trắng), đúng như nó nằm trong CV; không có thì null.
 * CV đọc từ PDF có thể mang dấu tiếng Việt dạng tổ hợp (NFD): thử lại sau khi đưa cả hai về NFC.
 */
export function findQuote(text: string, quote: string): string | null {
  const q = quote.trim();
  if (!q) return null;
  return search(text, q) ?? search(text.normalize('NFC'), q.normalize('NFC'));
}

function str(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  return t.length >= 1 && t.length <= max ? t : null;
}

const isCategory = (v: unknown): v is ReviewCategory => typeof v === 'string' && (REVIEW_CATEGORIES as readonly string[]).includes(v);

/**
 * Kết quả AI → kết quả lưu. Sai khung (không phải object, thiếu `items`, `summary` không phải chuỗi) → null để AiService thử
 * lại. Mục sai thì bỏ từng mục: loại lạ, trường sai kiểu hoặc quá dài, câu trích không có trong CV, `JD_MISMATCH` khi không
 * có JD, trùng (cùng loại, cùng câu). Chỉ chép các trường đã biết: trường điểm AI tự thêm không lọt ra ngoài.
 */
export function normalizeReview(json: unknown, text: string, hasJd: boolean): ReviewResult | null {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return null;
  const o = json as Record<string, unknown>;
  if (typeof o.summary !== 'string' || !Array.isArray(o.items)) return null;

  const items: ReviewItem[] = [];
  const seen = new Set<string>();
  for (const raw of o.items) {
    if (items.length >= MAX_REVIEW_ITEMS) break;
    if (typeof raw !== 'object' || raw === null) continue;
    const r = raw as Record<string, unknown>;
    if (!isCategory(r.category) || (r.category === 'JD_MISMATCH' && !hasJd)) continue;
    const quoteIn = str(r.quote, MAX_QUOTE);
    const problem = str(r.problem, MAX_TEXT);
    const suggestion = str(r.suggestion, MAX_TEXT);
    if (!quoteIn || !problem || !suggestion) continue;
    const quote = findQuote(text, quoteIn);
    if (!quote) continue;
    const key = `${r.category}\u0000${quote.replace(/\s+/g, ' ')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ category: r.category, quote, problem, suggestion });
  }
  return { summary: o.summary.trim().slice(0, MAX_SUMMARY), items };
}

/** Một lần chấm đầy đủ AI trả về: góp ý, 4 điểm có lý do, và yêu cầu rút từ JD (null khi không có JD). */
export interface AiReview extends ReviewResult {
  scores: CriterionScore<AiCriterion>[];
  requirements: Requirement[] | null;
}

/** Góp ý sai thì bỏ từng mục, nhưng điểm sai hoặc thiếu thì cả kết quả không dùng được → null để thử lại. */
export function normalizeAiReview(json: unknown, text: string, jdText: string | null): AiReview | null {
  const review = normalizeReview(json, text, jdText !== null);
  if (!review) return null;
  const o = json as Record<string, unknown>;
  const scores = normalizeCriteria(o.scores);
  if (!scores) return null;
  if (jdText === null) return { ...review, scores, requirements: null };
  const requirements = normalizeRequirements(o.requirements, jdText);
  return requirements && { ...review, scores, requirements };
}

/** JSON Schema gửi cho AI (ép khuôn trả về). */
export const REVIEW_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'items', 'scores', 'requirements'],
  properties: {
    summary: { type: 'string' },
    ...SCORE_PROPERTIES,
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['category', 'quote', 'problem', 'suggestion'],
        properties: {
          category: { type: 'string', enum: [...REVIEW_CATEGORIES] },
          quote: { type: 'string' },
          problem: { type: 'string' },
          suggestion: { type: 'string' },
        },
      },
    },
  },
} as const;
