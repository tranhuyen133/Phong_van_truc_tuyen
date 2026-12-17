import mammoth from 'mammoth';
import { getDocumentProxy } from 'unpdf';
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

interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

/** Gom các item cùng dòng (chênh lệch y <= 3pt) rồi nối trái-sang-phải. */
function joinColumnLines(items: PdfTextItem[]): string {
  if (items.length === 0) return '';
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const lines: PdfTextItem[][] = [];
  for (const item of sorted) {
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine[0].y - item.y) <= 3) {
      lastLine.push(item);
    } else {
      lines.push([item]);
    }
  }
  return lines
    .map((line) =>
      line
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .join('\n');
}

/**
 * Tách chữ một trang PDF theo bố cục 1 hoặc 2 cột dựa trên tọa độ (x, y).
 * Nếu có khoảng trống rõ rệt ở giữa trang (cả hai bên đều có nhiều dòng), đọc hết cột trái rồi mới sang cột phải.
 */
function extractPageColumns(items: PdfTextItem[], pageWidth: number): string {
  const nonEmpty = items.filter((i) => i.str.trim().length > 0);
  if (nonEmpty.length === 0) return '';

  const mid = pageWidth > 0 ? pageWidth / 2 : 297.5;
  const left = nonEmpty.filter((i) => i.x + i.width * 0.5 < mid - 10);
  const right = nonEmpty.filter((i) => i.x >= mid - 10);

  // Chỉ coi là 2 cột khi cả hai bên đều có nội dung đáng kể và không có nhiều dòng vắt ngang qua giữa trang
  const spanning = nonEmpty.filter((i) => i.x < mid - 20 && i.x + i.width > mid + 20);
  if (left.length >= 2 && right.length >= 2 && spanning.length <= 1) {
    return [joinColumnLines(left), joinColumnLines(right)].filter(Boolean).join('\n\n');
  }
  return joinColumnLines(nonEmpty);
}

async function extractPdfText(buf: Buffer): Promise<string> {
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const pages: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: PdfTextItem[] = [];
    for (const raw of content.items) {
      if (!('str' in raw) || typeof raw.str !== 'string') continue;
      const t = raw.transform as number[];
      items.push({ str: raw.str, x: t[4] ?? 0, y: t[5] ?? 0, width: raw.width ?? 0 });
    }
    const text = extractPageColumns(items, viewport.width);
    if (text) pages.push(text);
  }
  return pages.join('\n\n');
}

async function read(kind: ResumeKind, buf: Buffer): Promise<string> {
  if (kind === 'pdf') {
    return extractPdfText(buf);
  }
  const { value } = await mammoth.extractRawText({ buffer: buf });
  return value;
}

/** Lấy chữ thô từ PDF/DOCX trong bộ nhớ (không ghi file). Lỗi đọc hoặc quá hạn thì ném lỗi; nơi gọi đổi thành 422. */
export function readResumeText(kind: ResumeKind, buf: Buffer, ms = READ_TIMEOUT_MS): Promise<string> {
  return withTimeout(read(kind, buf), ms);
}
