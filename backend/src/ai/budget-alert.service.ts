import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])-01$/;

/** Khóa tháng của bảng budget_alerts: ngày 1 của tháng theo giờ Việt Nam, 'YYYY-MM-01'. Nguồn duy nhất để tính khóa tháng. */
export function monthKeyVn(now: Date = new Date()): string {
  return `${new Date(now.getTime() + VN_OFFSET_MS).toISOString().slice(0, 7)}-01`;
}

/** Chặn khóa sai dạng: ngày giữa tháng sẽ thành một khóa chính khác, tức có thể gửi nhiều email trong một tháng. */
function assertMonthKey(month: string): void {
  if (!MONTH_KEY.test(month)) throw new Error(`Khóa tháng phải có dạng YYYY-MM-01 (dùng monthKeyVn), nhận: ${month}`);
}

/**
 * FR-23: cảnh báo quản trị khi chi phí AI tháng chạm 80% trần, mỗi tháng tối đa một email.
 * `month` luôn là ngày 1 của tháng theo giờ Việt Nam, dạng 'YYYY-MM-01'.
 * claimed_at/sent_at (timestamptz) ghi bằng now() của Postgres, không truyền giờ từ Node: mọi tiến trình so cùng một đồng hồ.
 */
@Injectable()
export class BudgetAlertService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Giành quyền gửi cảnh báo của tháng; true = tiến trình này được gửi.
   * 1. Chưa có dòng của tháng → chèn dòng "đang giành" (sent_at null). Nhiều yêu cầu cùng lúc: khóa chính chỉ cho một dòng chèn được.
   * 2. Có dòng chưa gửi xong và đã giành quá 5 phút (người giành trước lỗi hoặc tắt giữa chừng) → giành lại.
   *    Một câu UPDATE có điều kiện: Postgres khóa dòng nên chỉ một tiến trình giành lại được.
   * 3. Còn lại (đang có người gửi, hoặc đã gửi xong) → false.
   */
  async claim(month: string, spentMicros: bigint, budgetMicros: bigint): Promise<boolean> {
    assertMonthKey(month);
    const inserted = await this.prisma.$queryRaw<{ month: Date }[]>`
      INSERT INTO budget_alerts (month, claimed_at, sent_at, spent_usd_micros, budget_usd_micros)
      VALUES (${month}::date, now(), NULL, ${spentMicros}, ${budgetMicros})
      ON CONFLICT (month) DO NOTHING
      RETURNING month`;
    if (inserted.length > 0) return true;

    const reclaimed = await this.prisma.$queryRaw<{ month: Date }[]>`
      UPDATE budget_alerts
      SET claimed_at = now(), spent_usd_micros = ${spentMicros}, budget_usd_micros = ${budgetMicros}
      WHERE month = ${month}::date AND sent_at IS NULL AND claimed_at < now() - interval '5 minutes'
      RETURNING month`;
    return reclaimed.length > 0;
  }

  /** Đánh dấu đã gửi xong cảnh báo của tháng. false = không có dòng của tháng (gọi sai tháng), không được coi là đã gửi. */
  async markSent(month: string): Promise<boolean> {
    assertMonthKey(month);
    const updated = await this.prisma.$executeRaw`UPDATE budget_alerts SET sent_at = now() WHERE month = ${month}::date`;
    return updated > 0;
  }
}
