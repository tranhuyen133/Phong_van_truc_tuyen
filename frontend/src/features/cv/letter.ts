import type { ResumeContact } from '@/lib/api';

const NAME = '[Họ và tên]';

/** Bản thảo thành từng đoạn (cách nhau bằng dòng trống). */
export function splitLetter(letter: string): string[] {
  return letter.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

/**
 * Điền họ tên vào chỗ trống AI để lại; liên hệ đặt dưới chỗ ký tên (lần xuất hiện cuối). Làm ở trình duyệt nên AI không thấy.
 * Không biết tên thì giữ nguyên chỗ trống.
 */
export function fillPersonal(letter: string, name: string, contact: ResumeContact | null): string {
  if (!name) return letter;
  const line = [contact?.email, contact?.phone].filter(Boolean).join(' · ');
  const at = letter.lastIndexOf(NAME);
  if (at < 0) return letter;
  const signed = `${letter.slice(0, at)}${name}${line ? `\n${line}` : ''}${letter.slice(at + NAME.length)}`;
  return signed.split(NAME).join(name);
}
