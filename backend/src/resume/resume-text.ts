/** FR-38: xử lý chữ CV thuần (không I/O), để test riêng. */

/** Ít hơn số ký tự (không tính khoảng trắng) này thì coi là CV ảnh, chưa đọc được. */
export const MIN_TEXT = 200;
/** Cắt chữ CV ở độ dài này trước khi lưu và gửi AI. */
export const MAX_TEXT = 20_000;
export const MAX_ITEMS = 20;
export const MAX_ITEM_LEN = 400;
export const MAX_SUMMARY = 600;
export const REDACTED = '[đã ẩn]';

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
/**
 * Số điện thoại: bắt đầu bằng `+mã nước`, `(0xx)` hoặc `0`, rồi 8–11 chữ số, xen dấu cách/chấm/gạch.
 * Không bắt năm, số liệu ("1200 ms", "15.000") vì những số đó không bắt đầu bằng 0 hoặc +, hoặc quá ngắn.
 */
const PHONE = /(?<![\w+])(?:\+\d{1,3}[\s.-]?|\(0\d{1,3}\)[\s.-]?|0)\d(?:[\s.-]?\d){7,10}(?!\d)/g;

export function redactContacts(text: string): string {
  return text.replace(EMAIL, REDACTED).replace(PHONE, REDACTED);
}

export type ResumeKind = 'pdf' | 'docx';

/** Nhận loại file theo byte đầu (không tin đuôi hay Content-Type do trình duyệt gửi). */
export function sniffKind(buf: Buffer): ResumeKind | null {
  if (buf.subarray(0, 4).toString('latin1') === '%PDF') return 'pdf';
  if (buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) return 'docx';
  return null;
}

/** Gom khoảng trắng thừa, cắt ở MAX_TEXT; quá ít chữ → null. */
export function usableText(raw: string): string | null {
  const text = raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t\f\v ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.replace(/\s/g, '').length < MIN_TEXT) return null;
  return text.slice(0, MAX_TEXT);
}

export interface ExtractedResume {
  summary: string;
  experience: string[];
  projects: string[];
  skills: string[];
  education: string[];
}

export const LIST_KEYS = ['experience', 'projects', 'skills', 'education'] as const;

export const EMPTY_EXTRACTED: ExtractedResume = { summary: '', experience: [], projects: [], skills: [], education: [] };

function list(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length > MAX_ITEMS) return null;
  const out: string[] = [];
  for (const item of v) {
    if (typeof item !== 'string') return null;
    const t = item.trim();
    if (t.length < 1 || t.length > MAX_ITEM_LEN) return null;
    out.push(t);
  }
  return out;
}

/** Kiểm khuôn phần tách (từ AI hoặc người dùng sửa). Sai → null. */
export function parseExtracted(v: unknown): ExtractedResume | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.summary !== 'string') return null;
  const summary = o.summary.trim();
  if (summary.length > MAX_SUMMARY) return null;
  const result: ExtractedResume = { summary, experience: [], projects: [], skills: [], education: [] };
  for (const key of LIST_KEYS) {
    const items = list(o[key]);
    if (!items) return null;
    result[key] = items;
  }
  return result;
}

/** Cắt chuỗi ở ranh giới câu hoặc từ, tránh cắt giữa một từ. */
export function truncateAtBoundary(text: string, maxLen: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxLen) return trimmed;
  const slice = trimmed.slice(0, maxLen);
  const sentenceEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (sentenceEnd >= Math.floor(maxLen * 0.5)) {
    return slice.slice(0, sentenceEnd + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(' ');
  if (lastSpace > 0) {
    return slice.slice(0, lastSpace).trim();
  }
  return slice;
}

/**
 * Kết quả AI: cắt cho vừa khuôn (20 phần tử, 400 ký tự, summary 600) tại ranh giới câu/từ, bỏ phần tử rỗng hoặc không phải chuỗi.
 * Chỉ trả null khi sai khung (thiếu khóa, sai kiểu gốc) để AiService thử lại. Người dùng sửa (PATCH) vẫn dùng parseExtracted chặt.
 */
export function normalizeExtracted(v: unknown): ExtractedResume | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.summary !== 'string') return null;
  const result: ExtractedResume = {
    summary: truncateAtBoundary(o.summary, MAX_SUMMARY),
    experience: [],
    projects: [],
    skills: [],
    education: [],
  };
  for (const key of LIST_KEYS) {
    const raw = o[key];
    if (!Array.isArray(raw)) return null;
    result[key] = raw
      .filter((x): x is string => typeof x === 'string')
      .map((x) => truncateAtBoundary(x, MAX_ITEM_LEN))
      .filter(Boolean)
      .slice(0, MAX_ITEMS);
  }
  return result;
}

/** JSON Schema gửi cho AI (ép khuôn trả về). */
export const EXTRACT_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', ...LIST_KEYS],
  properties: {
    summary: { type: 'string' },
    ...Object.fromEntries(LIST_KEYS.map((k) => [k, { type: 'array', items: { type: 'string' } }])),
  },
} as const;

/** FR-39: bản chép CV trong buổi, tối đa chừng này ký tự (≈ 1.200 token; tiếng Việt ~3 ký tự/token). */
export const MAX_SNAPSHOT = 3_600;

const SNAPSHOT_SECTIONS: { key: (typeof LIST_KEYS)[number]; label: string }[] = [
  { key: 'experience', label: 'Kinh nghiệm' },
  { key: 'projects', label: 'Dự án' },
  { key: 'skills', label: 'Kỹ năng' },
  { key: 'education', label: 'Học vấn' },
];

/** Dựng bản chép từ phần đã tách (không dùng chữ CV thô): gọn hơn và chắc chắn không có liên hệ. */
export function resumeSnapshot(e: ExtractedResume): string {
  const lines: string[] = [];
  if (e.summary.trim()) lines.push(`Tóm tắt: ${e.summary.trim()}`);
  for (const { key, label } of SNAPSHOT_SECTIONS) {
    if (e[key].length === 0) continue;
    lines.push(`${label}:`, ...e[key].map((x) => `- ${x}`));
  }
  return lines.join('\n').slice(0, MAX_SNAPSHOT);
}

/** Dòng đáng hỏi nhất trong bản chép: dự án đầu tiên, không có thì kinh nghiệm đầu tiên (AI giả dùng). */
export function resumeHighlight(snapshot: string): string | null {
  const lines = snapshot.split('\n');
  for (const label of ['Dự án:', 'Kinh nghiệm:']) {
    const i = lines.indexOf(label);
    const next = i >= 0 ? lines[i + 1] : undefined;
    if (next?.startsWith('- ')) return next.slice(2);
  }
  return null;
}
