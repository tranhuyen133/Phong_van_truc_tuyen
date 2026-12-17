import mammoth from 'mammoth';
import { getDocumentProxy } from 'unpdf';
import type { ResumeKind } from './resume-text.js';
import { headingOf, inlineHeading } from './resume-sections.js';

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
  /** Cỡ chữ (đơn vị trang); 0 nếu PDF không cho. */
  height: number;
}

interface PdfLine {
  text: string;
  y: number;
  height: number;
  /** Mép phải của dòng (x lớn nhất). */
  right: number;
}

/** Gom các item cùng dòng (chênh lệch y <= 3pt), trên xuống dưới, mỗi dòng nối trái-sang-phải. */
function groupLines(items: PdfTextItem[]): PdfLine[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const groups: PdfTextItem[][] = [];
  for (const item of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(last[0].y - item.y) <= 3) last.push(item);
    else groups.push([item]);
  }
  return groups
    .map((g) => ({
      text: g
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
      y: g[0].y,
      height: Math.max(...g.map((i) => i.height)),
      right: Math.max(...g.map((i) => i.x + i.width)),
    }))
    .filter((l) => l.text.length > 0);
}

/** Dòng liên hệ (email, đường dẫn) đứng riêng, không nối. */
const CONTACT_LINE = /@|:\/\/|^www\.|^[\w-]+\.(com|vn|io|dev|net|org)\b/i;

/**
 * Dòng `cur` là phần tiếp của dòng trên (bị ngắt khi hiển thị) khi nằm sát dòng trên và:
 * - bắt đầu bằng chữ thường (khoảng cách không quá 1,5 lần cỡ chữ), hoặc
 * - dòng trên chạy gần hết bề ngang cột (ngắt vì hết chỗ) và chưa hết câu (khoảng cách không quá 1,4 lần cỡ chữ).
 * Tiêu đề mục và dòng liên hệ không bao giờ nối. PDF không cho cỡ chữ thì chỉ dựa vào chữ thường.
 */
function continues(prev: PdfLine, prevText: string, cur: PdfLine, col: { left: number; right: number }): boolean {
  if (headingOf(prevText) || headingOf(cur.text) || inlineHeading(cur.text)) return false;
  if (CONTACT_LINE.test(cur.text) || CONTACT_LINE.test(prevText)) return false;
  const size = Math.min(prev.height, cur.height);
  const gap = prev.y - cur.y;
  const lower = /^\p{Ll}/u.test(cur.text);
  if (size <= 0) return lower;
  if (gap <= 0) return false;
  if (lower) return gap <= size * 1.5;
  const full = prev.right >= col.left + (col.right - col.left) * 0.85;
  return full && gap <= size * 1.4 && !/[.!?:;]$/.test(prevText);
}

/** Một cột → các dòng đã nối lại thành đoạn. */
function columnLines(items: PdfTextItem[]): string[] {
  const out: string[] = [];
  const col = { left: Math.min(...items.map((i) => i.x)), right: Math.max(...items.map((i) => i.x + i.width)) };
  let prev: PdfLine | null = null;
  for (const line of groupLines(items)) {
    if (prev && out.length > 0 && continues(prev, out[out.length - 1], line, col)) out[out.length - 1] += ` ${line.text}`;
    else out.push(line.text);
    prev = line;
  }
  return out;
}

/**
 * Tìm khe dọc giữa 2 cột: dải rộng nhất (ít nhất 12pt, trong khoảng 15–85% bề ngang trang) mà không chữ nào đè lên.
 * Không có khe → trang 1 cột (null).
 */
function findGutter(items: PdfTextItem[], pageWidth: number): number | null {
  const step = 2;
  const from = Math.floor((pageWidth * 0.15) / step);
  const to = Math.ceil((pageWidth * 0.85) / step);
  const covered: boolean[] = Array.from({ length: Math.ceil(pageWidth / step) + 1 }, () => false);
  for (const i of items) {
    for (let b = Math.floor(i.x / step); b <= Math.ceil((i.x + i.width) / step); b++) {
      if (b >= 0 && b < covered.length) covered[b] = true;
    }
  }
  let best: { start: number; len: number } | null = null;
  let start = -1;
  for (let b = from; b <= to + 1; b++) {
    const free = b <= to && !covered[b];
    if (free && start < 0) start = b;
    if (!free && start >= 0) {
      if (!best || b - start > best.len) best = { start, len: b - start };
      start = -1;
    }
  }
  return best && best.len * step >= 12 ? (best.start + best.len / 2) * step : null;
}

const isHeadingLine = (l: string) => headingOf(l) !== null || inlineHeading(l) !== null;

/**
 * Tách chữ một trang PDF 1 hoặc 2 cột theo tọa độ (specs/tai-cv, "Sửa lỗi tách CV 2 cột").
 * 2 cột: cột nhiều chữ hơn là cột chính, đọc trước. Các dòng đầu cột phụ (trước tiêu đề mục đầu tiên: ngày sinh, liên hệ,
 * nơi ở) đặt ngay sau phần đầu cột chính (họ tên, vị trí). Phần còn lại của cột phụ đọc sau cột chính.
 */
function extractPageColumns(items: PdfTextItem[], pageWidth: number): string {
  const nonEmpty = items.filter((i) => i.str.trim().length > 0);
  if (nonEmpty.length === 0) return '';
  const gutter = findGutter(nonEmpty, pageWidth > 0 ? pageWidth : 595);
  const left = gutter === null ? [] : columnLines(nonEmpty.filter((i) => i.x < gutter));
  const right = gutter === null ? [] : columnLines(nonEmpty.filter((i) => i.x >= gutter));
  if (left.length < 2 || right.length < 2) return columnLines(nonEmpty).join('\n');

  const size = (ls: string[]) => ls.join('').length;
  const [main, side] = size(right) > size(left) ? [right, left] : [left, right];
  const sideCut = side.findIndex(isHeadingLine);
  const sideHead = sideCut > 0 ? side.slice(0, sideCut) : [];
  const sideRest = sideCut > 0 ? side.slice(sideCut) : side;
  const mainCut = main.findIndex(isHeadingLine);
  const cut = sideHead.length > 0 && mainCut >= 0 ? mainCut : main.length;
  const mainPart = [...main.slice(0, cut), ...(cut < main.length ? sideHead : []), ...main.slice(cut)];
  const rest = cut < main.length ? sideRest : [...sideHead, ...sideRest];
  return [mainPart.join('\n'), rest.join('\n')].filter(Boolean).join('\n\n');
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
      items.push({ str: raw.str, x: t[4] ?? 0, y: t[5] ?? 0, width: raw.width ?? 0, height: raw.height ?? 0 });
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
