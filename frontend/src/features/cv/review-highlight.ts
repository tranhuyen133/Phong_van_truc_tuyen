/** Một đoạn chữ CV: `item` là chỉ số góp ý tô đoạn này, null nếu là chữ thường. */
export interface HighlightPart {
  text: string;
  item: number | null;
}

interface Range {
  start: number;
  end: number;
  item: number;
}

/** Đoạn được tô (theo thứ tự góp ý) và, với mỗi góp ý, chỉ số góp ý sở hữu đoạn tô chứa nó. */
function findRanges(text: string, quotes: string[]): { ranges: Range[]; owners: (number | null)[] } {
  const ranges: Range[] = [];
  const owners = quotes.map((q, item) => {
    const start = q ? text.indexOf(q) : -1;
    if (start < 0) return null;
    const end = start + q.length;
    const taken = ranges.find((r) => start < r.end && end > r.start);
    if (taken) return taken.item;
    ranges.push({ start, end, item });
    return item;
  });
  return { ranges, owners };
}

/** Mỗi góp ý xem ở câu tô nào: hai góp ý cùng câu thì chung một chỗ; câu không có trong CV thì null. */
export function markOwners(text: string, quotes: string[]): (number | null)[] {
  return findRanges(text, quotes).owners;
}

/**
 * FR-40: tách chữ CV để tô các câu được góp ý. Mỗi câu lấy lần xuất hiện đầu tiên; câu không có trong CV hoặc chồng lên
 * đoạn đã tô thì bỏ qua (thẻ góp ý vẫn hiện, chỉ không tô lần hai). Nối các đoạn lại ra đúng chữ CV ban đầu.
 */
export function splitHighlights(text: string, quotes: string[]): HighlightPart[] {
  const { ranges } = findRanges(text, quotes);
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
