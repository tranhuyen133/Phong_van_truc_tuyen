import mammoth from 'mammoth';
import { extractText } from 'unpdf';
import type { ResumeKind } from './resume-text.js';

/** Lấy chữ thô từ PDF/DOCX trong bộ nhớ (không ghi file). Lỗi đọc thì ném lỗi; nơi gọi đổi thành 422. */
export async function readResumeText(kind: ResumeKind, buf: Buffer): Promise<string> {
  if (kind === 'pdf') {
    const { text } = await extractText(new Uint8Array(buf), { mergePages: true });
    return text;
  }
  const { value } = await mammoth.extractRawText({ buffer: buf });
  return value;
}
