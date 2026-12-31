import { EMAIL, PHONE } from './resume-text.js';

/** Spec cv-day-du: liên hệ trong CV. Lưu riêng ở resumes.contact, chỉ để người dùng xem và xuất CV; KHÔNG đưa vào lời gọi AI. */
export interface ResumeContact {
  email: string;
  phone: string;
  location: string;
  link: string;
}

export const EMPTY_CONTACT: ResumeContact = { email: '', phone: '', location: '', link: '' };
const KEYS = ['email', 'phone', 'location', 'link'] as const;
const MAX_CONTACT = 200;
const LINK = /(?:https?:\/\/)?(?:www\.)?(?:github|linkedin)\.com\/[\w./%-]*[\w/%-]/i;

/** Tìm liên hệ bằng quy tắc trong chữ CV gốc (trước khi ẩn). Không đoán địa điểm: người dùng tự điền. */
export function findContact(text: string): ResumeContact {
  return {
    email: text.match(EMAIL)?.[0].slice(0, MAX_CONTACT) ?? '',
    phone: text.match(PHONE)?.[0] ?? '',
    location: '',
    link: LINK.exec(text)?.[0].slice(0, MAX_CONTACT) ?? '',
  };
}

/** Kiểm khuôn liên hệ (người dùng lưu, hoặc đọc từ DB). Thiếu ô → rỗng; sai → null. */
export function parseContact(v: unknown): ResumeContact | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const out = { ...EMPTY_CONTACT };
  for (const key of KEYS) {
    const raw = (v as Record<string, unknown>)[key];
    if (raw === undefined) continue;
    if (typeof raw !== 'string' || raw.trim().length > MAX_CONTACT) return null;
    out[key] = raw.trim();
  }
  return out;
}
