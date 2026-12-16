import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import type { ResumeKind } from './resume-text.js';

/** Đọc một CV tối đa chừng này; PDF dị dạng có thể làm thư viện chạy rất lâu. */
export const READ_TIMEOUT_MS = 10_000;

/** Hết hạn thì ném lỗi (nơi gọi đổi thành 422). Không hủy được công việc bên dưới, chỉ không chờ nữa. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error('ResumeReadTimeout');
      e.name = 'ResumeReadTimeout';
      reject(e);
    }, ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

async function read(kind: ResumeKind, buf: Buffer): Promise<string> {
  if (kind === 'pdf') {
    const { text } = await extractText(new Uint8Array(buf), { mergePages: true });
    return text;
  }
  const { value } = await mammoth.extractRawText({ buffer: buf });
  return value;
}

/** Lấy chữ thô từ PDF/DOCX trong bộ nhớ (không ghi file). Lỗi đọc hoặc quá hạn thì ném lỗi; nơi gọi đổi thành 422. */
export function readResumeText(kind: ResumeKind, buf: Buffer, ms = READ_TIMEOUT_MS): Promise<string> {
  return withTimeout(read(kind, buf), ms);
}
