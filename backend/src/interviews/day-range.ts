import { BadRequestException } from '@nestjs/common';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Khoảng ngày theo giờ Việt Nam (gồm cả hai đầu) thành [gte, lt) để lọc cột thời gian; không có đầu nào thì null. */
export function dayRange(from?: string, to?: string, maxDays?: number): { gte?: Date; lt?: Date } | null {
  if (!from && !to) return null;
  const start = from ? new Date(`${from}T00:00:00+07:00`) : null;
  const last = to ? new Date(`${to}T00:00:00+07:00`) : null;
  if ([start, last].some((d) => d && Number.isNaN(d.getTime()))) throw new BadRequestException('Ngày không hợp lệ.');
  const end = last ? new Date(last.getTime() + DAY_MS) : null;
  if (start && end) {
    if (start >= end) throw new BadRequestException('"Từ ngày" phải trước hoặc bằng "Đến ngày".');
    if (maxDays && end.getTime() - start.getTime() > maxDays * DAY_MS) throw new BadRequestException(`Chỉ xem được tối đa ${maxDays} ngày mỗi lần.`);
  }
  return { ...(start ? { gte: start } : {}), ...(end ? { lt: end } : {}) };
}
