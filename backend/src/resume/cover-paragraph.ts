import type { ResumeContact } from './resume-contact.js';
import { EMAIL, PHONE } from './resume-text.js';

/**
 * specs/cv-day-du, mục 17–18: viết lại một đoạn thư (hàm thuần). Đoạn người dùng gửi lên đã có họ tên, liên hệ thật;
 * trước khi gửi AI thì thay bằng chỗ trống, AI trả về thì điền lại đúng chữ cũ.
 */

export const MAX_PARAGRAPH = 2000;

export interface Hidden {
  /** Chỗ trống đứng thay, ví dụ [Họ và tên]. */
  mark: string;
  value: string;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function hidePersonal(text: string, names: string[], contact: ResumeContact): { text: string; hidden: Hidden[] } {
  const hidden: Hidden[] = [];
  let out = text;
  const hide = (label: string, pattern: RegExp) => {
    out = out.replace(pattern, (value) => {
      const known = hidden.find((h) => h.value === value);
      if (known) return known.mark;
      const nth = hidden.filter((h) => h.mark.startsWith(`[${label}`)).length + 1;
      const mark = nth === 1 ? `[${label}]` : `[${label} ${nth}]`;
      hidden.push({ mark, value });
      return mark;
    });
  };
  /** Khớp trọn từ, không phân biệt hoa thường; chuỗi dài trước để "Trần Thị Lan" không bị cắt thành "Lan". */
  const words = (values: string[]) => {
    const list = values.map((v) => v.trim()).filter((v) => v.length >= 2).sort((a, b) => b.length - a.length);
    return list.length === 0 ? null : new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.map(escapeRegex).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  };

  const link = words([contact.link]);
  if (link) hide('Liên kết', link);
  hide('Email', EMAIL);
  const phone = words([contact.phone]);
  if (phone) hide('Số điện thoại', phone);
  hide('Số điện thoại', PHONE);
  const name = words(names);
  if (name) hide('Họ và tên', name);
  return { text: out, hidden };
}

export function restorePersonal(text: string, hidden: Hidden[]): string {
  return hidden.reduce((t, h) => t.split(h.mark).join(h.value), text);
}

/** Kết quả AI → một đoạn (gộp dòng trống). Sai khuôn, rỗng, quá dài, hoặc làm mất chỗ trống đang giữ → null để thử lại. */
export function normalizeParagraph(json: unknown, hidden: Hidden[]): string | null {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return null;
  const raw = (json as Record<string, unknown>).paragraph;
  if (typeof raw !== 'string') return null;
  const p = raw.trim().replace(/\n\s*\n/g, '\n');
  if (p.length < 1 || p.length > MAX_PARAGRAPH) return null;
  return hidden.every((h) => p.includes(h.mark)) ? p : null;
}

export const PARAGRAPH_SCHEMA = {
  type: 'object',
  properties: { paragraph: { type: 'string' } },
  required: ['paragraph'],
  additionalProperties: false,
} as const;
