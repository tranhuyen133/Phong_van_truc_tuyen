/** Một đoạn chữ CV: `item` là chỉ số góp ý tô đoạn này, null nếu là chữ thường. */
export interface HighlightPart {
  text: string;
  item: number | null;
}

/**
 * FR-40: tách chữ CV để tô các câu được góp ý. Mỗi câu lấy lần xuất hiện đầu tiên; câu không có trong CV hoặc chồng lên
 * đoạn đã tô thì bỏ qua (thẻ góp ý vẫn hiện, chỉ không tô lần hai). Nối các đoạn lại ra đúng chữ CV ban đầu.
 */
export function splitHighlights(text: string, quotes: string[]): HighlightPart[] {
  const ranges: { start: number; end: number; item: number }[] = [];
  quotes.forEach((q, item) => {
    if (!q) return;
    const start = text.indexOf(q);
    if (start < 0) return;
    const end = start + q.length;
    if (ranges.some((r) => start < r.end && end > r.start)) return;
    ranges.push({ start, end, item });
  });
  ranges.sort((a, b) => a.start - b.start);

  const parts: HighlightPart[] = [];
  let at = 0;
  for (const r of ranges) {
    if (r.start > at) parts.push({ text: text.slice(at, r.start), item: null });
    parts.push({ text: text.slice(r.start, r.end), item: r.item });
    at = r.end;
  }
  if (at < text.length || parts.length === 0) parts.push({ text: text.slice(at), item: null });
  return parts;
}
