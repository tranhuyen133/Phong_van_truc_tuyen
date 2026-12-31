import type { ResumeContact } from './resume-contact.js';
import type { ResumeDetails } from './resume-details.js';
import { REDACTED } from './resume-text.js';

/**
 * specs/cv-day-du, GĐ 2: điểm CV thang 1–4 và so khớp JD (hàm thuần).
 * AI chấm 4 tiêu chí và rút yêu cầu từ JD; "Dễ đọc bằng máy" và việc đối chiếu JD với CV do mã nguồn làm, nên kiểm lại được.
 */

export const AI_CRITERIA = ['STRUCTURE', 'EXPERIENCE', 'SKILLS', 'SPELLING'] as const;
export type AiCriterion = (typeof AI_CRITERIA)[number];
export type CriterionKey = AiCriterion | 'MACHINE';

export interface CriterionScore<K extends string = CriterionKey> {
  key: K;
  score: 1 | 2 | 3 | 4;
  reason: string;
}

export interface CvScores {
  /** Trung bình 5 tiêu chí, một chữ số sau dấu phẩy. */
  overall: number;
  criteria: CriterionScore[];
}

/** REQUIRED tính vào "Đạt x/y yêu cầu"; KEYWORD là từ khóa phụ, chỉ gợi ý thêm. */
export interface Requirement {
  name: string;
  kind: 'REQUIRED' | 'KEYWORD';
  /** Cách viết khác của cùng một thứ, ví dụ Go → Golang. */
  aliases: string[];
}

export interface JobMatch {
  matched: string[];
  missing: string[];
  keywords: string[];
}

const MAX_REASON = 400;
const MAX_NAME = 80;
const MAX_ALIASES = 6;
const MAX_REQUIREMENTS = 30;

const isScore = (v: unknown): v is 1 | 2 | 3 | 4 => v === 1 || v === 2 || v === 3 || v === 4;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Bốn điểm của AI, theo thứ tự cố định. Thiếu tiêu chí, điểm ngoài 1–4 hoặc không có lý do → null (thử lại rồi 502). */
export function normalizeCriteria(raw: unknown): CriterionScore<AiCriterion>[] | null {
  if (!Array.isArray(raw)) return null;
  const out: CriterionScore<AiCriterion>[] = [];
  for (const key of AI_CRITERIA) {
    const c: unknown = raw.find((x) => isRecord(x) && x.key === key);
    if (!isRecord(c) || !isScore(c.score) || typeof c.reason !== 'string' || !c.reason.trim()) return null;
    out.push({ key, score: c.score, reason: c.reason.trim().slice(0, MAX_REASON) });
  }
  return out;
}

export function overallScore(criteria: { score: number }[]): number {
  return Math.round((criteria.reduce((n, c) => n + c.score, 0) / criteria.length) * 10) / 10;
}

/** Năm (2024) hoặc tháng/năm (06/2024, 07/22). */
const DATE = /\b(?:19|20)\d{2}\b|\b\d{1,2}\/\d{2}\b/;
/** Ký tự hỏng hay gặp khi máy đọc PDF: ký tự thay thế, vùng dùng riêng của font, mã (cid:12). */
const BROKEN = /[\uFFFD\uE000-\uF8FF]|\(cid:\d+\)/g;

/** Bốn điều kiện để phần mềm đọc được CV, mỗi điều một điểm (thấp nhất là 1). Không phải điểm của phần mềm tuyển dụng thật. */
export function machineScore(text: string, d: ResumeDetails, contact: ResumeContact): CriterionScore {
  const problems: string[] = [];
  const sections = [
    d.experience.length + d.projects.length === 0 && 'Kinh nghiệm hoặc Dự án',
    d.skills.length === 0 && 'Kỹ năng',
    d.education.length === 0 && 'Học vấn',
  ].filter((x): x is string => typeof x === 'string');
  if (sections.length > 0) problems.push(`chưa thấy mục ${sections.join(', ')}`);
  // CV tải trước khi có thẻ liên hệ chỉ còn dấu "[đã ẩn]" trong chữ.
  if (!contact.email && !contact.phone && !text.includes(REDACTED)) problems.push('chưa thấy email hoặc số điện thoại');
  if (!DATE.test(text)) problems.push('chưa có mốc thời gian (tháng/năm)');
  if ((text.match(BROKEN)?.length ?? 0) > text.length / 100) problems.push('nhiều ký tự máy không đọc được');
  const score = Math.max(1, 4 - problems.length) as 1 | 2 | 3 | 4;
  const reason =
    problems.length === 0
      ? 'Đủ các mục chính, có liên hệ, có mốc thời gian, chữ đọc được.'
      : `Cần sửa: ${problems.join('; ')}.`;
  return { key: 'MACHINE', score, reason };
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

/**
 * Chữ có nhắc tới từ khóa không: không phân biệt hoa/thường, dấu tiếng Việt, dấu cách/chấm/gạch ("Node.js" = "NodeJS").
 * Khớp trọn từ: "Java" không khớp "JavaScript", "C" không khớp "C++". Từ khóa tới 3 ký tự thì phân biệt dấu, vì bỏ dấu
 * dễ nhầm ("Go" và "gỗ").
 */
export function mentions(text: string, term: string): boolean {
  const spaced = term.trim().normalize('NFC').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2');
  const norm = term.trim().normalize('NFC').length <= 3 ? (s: string) => s.normalize('NFC').toLowerCase() : fold;
  const parts = norm(spaced).split(/[\s._/-]+/).filter(Boolean).map(escapeRegex);
  if (parts.length === 0) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}+#])${parts.join('[\\s._/-]*')}(?![\\p{L}\\p{N}+#])`, 'u').test(norm(text));
}

const mentionsAny = (text: string, r: Requirement) => [r.name, ...r.aliases].some((t) => mentions(text, t));

/** Yêu cầu AI rút từ JD. Bỏ mục sai kiểu, trùng tên, hoặc không hề có trong JD (AI bịa). Không phải mảng → null để thử lại. */
export function normalizeRequirements(raw: unknown, jdText: string): Requirement[] | null {
  if (!Array.isArray(raw)) return null;
  const out: Requirement[] = [];
  const seen = new Set<string>();
  for (const r of raw) {
    if (out.length >= MAX_REQUIREMENTS) break;
    if (!isRecord(r) || typeof r.name !== 'string' || (r.kind !== 'REQUIRED' && r.kind !== 'KEYWORD')) continue;
    const name = r.name.trim();
    if (!name || name.length > MAX_NAME || seen.has(fold(name))) continue;
    const aliases = (Array.isArray(r.aliases) ? r.aliases : [])
      .filter((a): a is string => typeof a === 'string' && a.trim().length > 0 && a.length <= MAX_NAME)
      .map((a) => a.trim())
      .slice(0, MAX_ALIASES);
    const req: Requirement = { name, kind: r.kind, aliases };
    if (!mentionsAny(jdText, req)) continue;
    seen.add(fold(name));
    out.push(req);
  }
  return out;
}

export function matchJob(requirements: Requirement[], cvText: string): JobMatch {
  const has = (r: Requirement) => mentionsAny(cvText, r);
  const required = requirements.filter((r) => r.kind === 'REQUIRED');
  return {
    matched: required.filter(has).map((r) => r.name),
    missing: required.filter((r) => !has(r)).map((r) => r.name),
    keywords: requirements.filter((r) => r.kind === 'KEYWORD' && !has(r)).map((r) => r.name),
  };
}

/** Phần thêm vào khuôn trả về của lượt chấm CV (đi cùng REVIEW_SCHEMA). */
export const SCORE_PROPERTIES = {
  scores: {
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: false,
      required: ['key', 'score', 'reason'],
      properties: {
        key: { type: 'string', enum: [...AI_CRITERIA] },
        score: { type: 'integer', enum: [1, 2, 3, 4] },
        reason: { type: 'string' },
      },
    },
  },
  requirements: {
    type: 'array',
    items: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'kind', 'aliases'],
      properties: {
        name: { type: 'string' },
        kind: { type: 'string', enum: ['REQUIRED', 'KEYWORD'] },
        aliases: { type: 'array', items: { type: 'string' } },
      },
    },
  },
} as const;
