/**
 * Giờ Việt Nam (UTC+7, không đổi giờ mùa hè): nguồn duy nhất cho ngày, tháng và khoảng tháng.
 * DB lưu giờ UTC; mọi ranh giới "hôm nay", "tháng này" của sản phẩm tính theo giờ VN.
 */
export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Date đã cộng 7 giờ: đọc bằng getUTC* để ra giờ VN (chỉ để hiển thị/tách ngày, không lưu). */
export function vnClock(at: Date): Date {
  return new Date(at.getTime() + VN_OFFSET_MS);
}

/** Ngày theo giờ VN, 'YYYY-MM-DD'. */
export function vnDay(now: Date = new Date()): string {
  return vnClock(now).toISOString().slice(0, 10);
}

/** Ngày 1 của tháng theo giờ VN, 'YYYY-MM-01' (khóa tháng của budget_alerts). */
export function monthKeyVn(now: Date = new Date()): string {
  return `${vnDay(now).slice(0, 7)}-01`;
}

/** Khóa của tháng kế tiếp: '2026-12-01' → '2027-01-01'. */
export function nextMonthKey(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

/** Tháng (giờ VN) chứa `now`: khóa tháng và khoảng [gte, lt) theo UTC để lọc cột thời gian. */
export function monthRangeVn(now: Date = new Date()): { month: string; gte: Date; lt: Date } {
  const month = monthKeyVn(now);
  return {
    month,
    gte: new Date(`${month}T00:00:00+07:00`),
    lt: new Date(`${nextMonthKey(month)}T00:00:00+07:00`),
  };
}
