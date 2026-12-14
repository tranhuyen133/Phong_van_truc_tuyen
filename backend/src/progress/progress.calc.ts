/** Hàm thuần cho trang Tiến bộ (không đụng DB) — dễ test riêng. */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Ngày theo giờ Việt Nam, dạng "YYYY-MM-DD". */
export function vnDate(d: Date): string {
  return new Date(d.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

/** n ngày gần nhất (cũ → mới), kết thúc ở hôm nay theo giờ VN. */
export function lastDaysVn(n: number, now = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(vnDate(new Date(now.getTime() - i * DAY_MS)));
  return out;
}

function prevDay(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) - DAY_MS).toISOString().slice(0, 10);
}

/**
 * Chuỗi ngày luyện liên tục. `dates`: các ngày có buổi (có thể trùng, không cần sắp xếp).
 * Hôm nay chưa luyện thì chuỗi chưa đứt: tính lùi từ hôm qua.
 */
export function streaks(dates: string[], today: string): { current: number; longest: number } {
  const set = new Set(dates);
  const sorted = [...set].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    run = prev !== null && prevDay(d) === prev ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  let current = 0;
  let cursor = set.has(today) ? today : prevDay(today);
  while (set.has(cursor)) {
    current += 1;
    cursor = prevDay(cursor);
  }
  return { current, longest };
}

export type Scores = Record<string, number | null>;

export interface CriterionSummary {
  key: string;
  latest: number | null;
  change: number | null;
}

/**
 * Tóm tắt theo tiêu chí. `points` xếp cũ → mới.
 * change = điểm buổi mới nhất − điểm buổi cũ nhất có điểm; mạnh/yếu theo trung bình 3 buổi gần nhất.
 */
export function summarize(
  keys: string[],
  points: { scores: Scores }[],
): { perCriterion: CriterionSummary[]; strongest: string | null; weakest: string | null } {
  if (points.length === 0) return { perCriterion: [], strongest: null, weakest: null };
  const valuesOf = (key: string, from: { scores: Scores }[]) =>
    from.map((p) => p.scores[key]).filter((v): v is number => typeof v === 'number');

  const perCriterion = keys.map((key) => {
    const vals = valuesOf(key, points);
    if (vals.length === 0) return { key, latest: null, change: null };
    const latest = vals[vals.length - 1];
    return { key, latest, change: latest - vals[0] };
  });

  const recent = points.slice(-3);
  const avgs = keys
    .map((key) => {
      const vals = valuesOf(key, recent);
      return { key, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
    })
    .filter((x): x is { key: string; avg: number } => x.avg !== null);
  // Hòa điểm: giữ tiêu chí đứng trước trong cấu hình.
  const strongest = avgs.reduce<typeof avgs[number] | null>((best, x) => (!best || x.avg > best.avg ? x : best), null);
  const weakest = avgs.reduce<typeof avgs[number] | null>((low, x) => (!low || x.avg < low.avg ? x : low), null);
  return { perCriterion, strongest: strongest?.key ?? null, weakest: weakest?.key ?? null };
}
