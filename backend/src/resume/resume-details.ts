import { findQuote } from './review-result.js';
import {
  EMPTY_EXTRACTED,
  MAX_ITEMS,
  MAX_ITEM_LEN,
  MAX_SHORT,
  MAX_SUMMARY,
  normalizeExtracted,
  parseExtracted,
  truncateAtBoundary,
  type ExtractedResume,
} from './resume-text.js';

/**
 * Spec cv-day-du: CV có cấu trúc (nguồn chính). Các dòng chữ `ExtractedResume` mà buổi luyện, góp ý và thư đang dùng được ghép
 * lại từ đây (`flattenDetails`), nên những chỗ đó không phải biết khuôn mới. Lưu chung cột: { ...dòng chữ, details }.
 */

/** Chỗ AI không chắc: lý do và câu gốc trong CV để tô vàng (quote rỗng = không tìm thấy câu). null = không cần kiểm. */
export interface Check {
  reason: string;
  quote: string;
}
export interface Job {
  company: string;
  role: string;
  period: string;
  bullets: string[];
  check: Check | null;
}
export interface Project {
  name: string;
  tech: string;
  result: string;
  check: Check | null;
}
export interface School {
  school: string;
  major: string;
  period: string;
  gpa: string;
  check: Check | null;
}
export interface Certificate {
  name: string;
  year: string;
  check: Check | null;
}
export interface ResumeDetails {
  fullName: string;
  targetRole: string;
  summary: string;
  experience: Job[];
  projects: Project[];
  education: School[];
  certificates: Certificate[];
  skills: string[];
  languages: string[];
}

const MAX_QUOTE = 300;

/** Sai khuôn khi đọc chặt; chỉ dùng trong file này. */
class BadShape extends Error {}

/** Đọc một ô chữ. Chặt (người dùng lưu, đọc DB): sai kiểu hoặc quá dài là sai khuôn. Lỏng (AI): sai kiểu → rỗng, quá dài → cắt. */
type Text = (v: unknown, max: number) => string;
const strict: Text = (v, max) => {
  if (v === undefined) return '';
  if (typeof v !== 'string' || v.trim().length > max) throw new BadShape();
  return v.trim();
};
const loose: Text = (v, max) => (typeof v === 'string' ? truncateAtBoundary(v, max) : '');

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function read(v: unknown, text: Text): ResumeDetails {
  const isStrict = text === strict;
  if (!isObject(v) || typeof v.summary !== 'string') throw new BadShape();

  const items = (key: string, optional = false): unknown[] => {
    const raw = v[key];
    if (raw === undefined && optional) return [];
    if (!Array.isArray(raw) || (isStrict && raw.length > MAX_ITEMS)) throw new BadShape();
    return raw;
  };
  const lines = (raw: unknown[]) => raw.map((x) => text(x, MAX_ITEM_LEN)).filter(Boolean).slice(0, MAX_ITEMS);
  const check = (raw: unknown): Check | null => {
    if (!isObject(raw)) {
      if (isStrict && raw !== null && raw !== undefined) throw new BadShape();
      return null;
    }
    const reason = text(raw.reason, MAX_ITEM_LEN);
    return reason ? { reason, quote: text(raw.quote, MAX_QUOTE) } : null;
  };
  /** Đọc từng mục, bỏ mục trống. `line`: cách nhận một mục chỉ là chuỗi (AI đôi khi trả vậy). */
  const list = <T extends object>(key: string, line: (s: string) => Partial<T>, one: (o: Record<string, unknown>) => T, optional = false): T[] =>
    items(key, optional)
      .map((x) => {
        if (isObject(x)) return one(x);
        if (isStrict) throw new BadShape();
        return one(line(loose(x, MAX_ITEM_LEN)) as Record<string, unknown>);
      })
      .filter((o) => Object.values(o).some((f) => (Array.isArray(f) ? f.length > 0 : typeof f === 'string' && f !== '')))
      .slice(0, MAX_ITEMS);

  return {
    fullName: text(v.fullName, MAX_SHORT),
    targetRole: text(v.targetRole, MAX_SHORT),
    summary: text(v.summary, MAX_SUMMARY),
    experience: list<Job>('experience', (s) => ({ bullets: [s] }), (o) => {
      if (isStrict && !Array.isArray(o.bullets)) throw new BadShape();
      const bullets = Array.isArray(o.bullets) ? o.bullets : [];
      if (isStrict && bullets.length > MAX_ITEMS) throw new BadShape();
      return {
        company: text(o.company, MAX_SHORT),
        role: text(o.role, MAX_SHORT),
        period: text(o.period, MAX_SHORT),
        bullets: lines(bullets),
        check: check(o.check),
      };
    }),
    projects: list<Project>('projects', (s) => projectOf(s), (o) => ({
      name: text(o.name, MAX_SHORT),
      tech: text(o.tech, MAX_ITEM_LEN),
      result: text(o.result, MAX_ITEM_LEN),
      check: check(o.check),
    })),
    education: list<School>('education', (s) => ({ school: s }), (o) => ({
      school: text(o.school, MAX_ITEM_LEN),
      major: text(o.major, MAX_SHORT),
      period: text(o.period, MAX_SHORT),
      gpa: text(o.gpa, MAX_SHORT),
      check: check(o.check),
    })),
    certificates: list<Certificate>('certificates', (s) => ({ name: s }), (o) => ({
      name: text(o.name, MAX_ITEM_LEN),
      year: text(o.year, MAX_SHORT),
      check: check(o.check),
    }), true),
    skills: lines(items('skills')),
    languages: lines(items('languages', true)),
  };
}

/** Một dòng dự án cũ: ngắn thì là tên dự án, dài thì là phần mô tả. */
const projectOf = (s: string): Partial<Project> => (s.length <= MAX_SHORT ? { name: s } : { result: s });

function attempt(v: unknown, text: Text): ResumeDetails | null {
  try {
    return read(v, text);
  } catch (e) {
    if (e instanceof BadShape) return null;
    throw e;
  }
}

/** Kiểm khuôn phần người dùng lưu. Bỏ mục trống; sai khuôn → null. */
export const parseDetails = (v: unknown): ResumeDetails | null => attempt(v, strict);

/** Kết quả AI: cắt cho vừa, sai khung → null để thử lại. Câu trích không có thật trong CV thì bỏ câu, vẫn giữ dấu cần kiểm. */
export function normalizeDetails(v: unknown, text: string): ResumeDetails | null {
  const d = attempt(v, loose);
  if (!d) return null;
  for (const item of [...d.experience, ...d.projects, ...d.education, ...d.certificates]) {
    if (item.check) item.check.quote = findQuote(text, item.check.quote) ?? '';
  }
  return d;
}

/** Dựng cấu trúc từ CV lưu theo khuôn cũ: mỗi dòng thành một mục, giữ nguyên chữ. */
export function detailsFromFlat(e: ExtractedResume): ResumeDetails {
  return {
    fullName: e.fullName ?? '',
    targetRole: e.targetRole ?? '',
    summary: e.summary,
    experience: e.experience.map((s) => ({ company: '', role: '', period: '', bullets: [s], check: null })),
    projects: e.projects.map((s) => ({ name: '', tech: '', result: '', ...projectOf(s), check: null })),
    education: e.education.map((s) => ({ school: s, major: '', period: '', gpa: '', check: null })),
    certificates: [],
    skills: e.skills,
    languages: e.languages ?? [],
  };
}

/** Đọc cột resumes.extracted: có `details` đúng khuôn thì dùng, không thì dựng từ các dòng chữ. */
export function detailsOf(column: unknown): ResumeDetails {
  const saved = isObject(column) && column.details !== undefined ? parseDetails(column.details) : null;
  return saved ?? detailsFromFlat(parseExtracted(column) ?? EMPTY_EXTRACTED);
}

const joinLine = (head: string, body: string) => [head, body].filter(Boolean).join(': ');
const withParens = (s: string, extra: string) => (extra ? (s ? `${s} (${extra})` : extra) : s);

/** Ghép thành các dòng chữ như khuôn cũ. Chứng chỉ nằm chung mục Học vấn như trước. */
export function flattenDetails(d: ResumeDetails): ExtractedResume {
  const flat = {
    fullName: d.fullName,
    targetRole: d.targetRole,
    summary: d.summary,
    experience: d.experience.map((j) => joinLine(withParens([j.role, j.company].filter(Boolean).join(' tại '), j.period), j.bullets.join('; '))),
    projects: d.projects.map((p) => joinLine(withParens(p.name, p.tech), p.result)),
    skills: d.skills,
    education: [
      ...d.education.map((s) => [s.school, s.major && `ngành ${s.major}`, s.period, s.gpa && `GPA ${s.gpa}`].filter(Boolean).join(', ')),
      ...d.certificates.map((c) => withParens(c.name, c.year)),
    ],
    languages: d.languages,
  };
  // Dòng ghép có thể dài hơn 400 ký tự: cắt ở ranh giới câu/từ.
  return normalizeExtracted(flat) ?? EMPTY_EXTRACTED;
}

const str = { type: 'string' } as const;
const object = <T extends Record<string, unknown>>(properties: T) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});
const checkSchema = object({ reason: str, quote: str });
const listOf = (items: unknown) => ({ type: 'array', items });

/** JSON Schema gửi cho AI. Không có ô liên hệ. `check.reason` rỗng = chắc chắn. */
export const DETAILS_SCHEMA = object({
  fullName: str,
  targetRole: str,
  summary: str,
  experience: listOf(object({ company: str, role: str, period: str, bullets: listOf(str), check: checkSchema })),
  projects: listOf(object({ name: str, tech: str, result: str, check: checkSchema })),
  education: listOf(object({ school: str, major: str, period: str, gpa: str, check: checkSchema })),
  certificates: listOf(object({ name: str, year: str, check: checkSchema })),
  skills: listOf(str),
  languages: listOf(str),
});
