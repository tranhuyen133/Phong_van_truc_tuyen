import { Inject, Injectable, Logger } from '@nestjs/common';
import { monthRangeVn, nextMonthKey } from '../common/vn-time.js';
import { requiresProductionConfig } from '../config/env-check.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Cấu hình cảnh báo chi phí (FR-23), dựng trong AiModule từ biến môi trường. */
export interface BudgetAlertConfig {
  /** Trần chi phí AI tháng (USD), AI_MONTHLY_BUDGET_USD. */
  monthlyBudgetUsd: number;
  /** Người nhận, ADMIN_ALERT_EMAIL; null = chưa cấu hình. */
  adminEmail: string | null;
  /** Giới hạn tổng cho một lần gửi email cảnh báo (kết nối + gửi). Spec: 30 giây, nhỏ hơn hẳn ngưỡng giành lại 5 phút. */
  sendTimeoutMs: number;
}

/**
 * Dựng cấu hình từ biến môi trường, chạy một lần lúc khởi động.
 * Thiếu ADMIN_ALERT_EMAIL: production dừng khởi động (giống SMTP_HOST); dev/test cảnh báo một lần, không gửi cảnh báo.
 */
export function budgetAlertConfig(env: NodeJS.ProcessEnv, monthlyBudgetUsd: number): BudgetAlertConfig {
  const adminEmail = env.ADMIN_ALERT_EMAIL?.trim() || null;
  if (!adminEmail) {
    if (requiresProductionConfig(env)) throw new Error('Thiếu ADMIN_ALERT_EMAIL: cần người nhận cảnh báo chi phí AI ở production.');
    new Logger(BudgetAlertService.name).warn('Chưa đặt ADMIN_ALERT_EMAIL: sẽ không gửi email cảnh báo chi phí AI.');
  }
  return { monthlyBudgetUsd, adminEmail, sendTimeoutMs: 30_000 };
}

/** Chờ `work` tối đa `ms`; quá thì báo lỗi. Không hủy được `work` đang chạy (xem mục Giới hạn của spec). */
async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Gửi email quá ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export const BUDGET_ALERT_CONFIG = Symbol('BUDGET_ALERT_CONFIG');

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])-01$/;

/** Kết quả giành quyền gửi: được gửi / tháng đã gửi xong / tiến trình khác đang gửi (chưa quá 5 phút). */
export type ClaimResult = 'claimed' | 'sent' | 'busy';

/** Tên và mã lỗi để ghi log; không dùng message (lỗi SMTP có thể chứa địa chỉ người nhận). */
function errorTag(err: unknown): string {
  if (!(err instanceof Error)) return 'unknown';
  const code = (err as { code?: unknown }).code;
  return typeof code === 'string' || typeof code === 'number' ? `${err.name} (${code})` : err.name;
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
  private readonly logger = new Logger(BudgetAlertService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @Inject(BUDGET_ALERT_CONFIG) private readonly config: BudgetAlertConfig,
  ) {}

  /** Tháng mà tiến trình này đã biết là gửi xong: bỏ qua mọi truy vấn cho tới khi sang tháng mới. Mất khi khởi động lại (DB vẫn chặn gửi trùng). */
  private sentMonth: string | null = null;

  /**
   * Gọi sau mỗi lần ghi ai_usage: tháng (giờ VN) của `now` đã dùng từ 80% trần và chưa gửi xong thì giành quyền rồi gửi email.
   * Không bao giờ ném lỗi (AiService gọi mà không chờ): mọi lỗi, kể cả DB, chỉ ghi log.
   */
  async checkAfterUsage(now: Date = new Date()): Promise<void> {
    try {
      await this.check(now);
    } catch (err) {
      this.logger.error(`Kiểm tra cảnh báo chi phí AI thất bại: ${errorTag(err)}`);
    }
  }

  private async check(now: Date): Promise<void> {
    const { month, gte, lt } = monthRangeVn(now);
    if (this.sentMonth === month) return;
    const { adminEmail } = this.config;
    const budgetMicros = BigInt(Math.round(this.config.monthlyBudgetUsd * 1_000_000));
    if (!adminEmail || budgetMicros <= 0n) return;

    // Ranh giới tháng theo giờ Việt Nam: 00:00 ngày 1 giờ VN = 17:00 UTC ngày cuối tháng trước.
    const agg = await this.prisma.aiUsage.aggregate({
      _sum: { costUsdMicros: true },
      where: { createdAt: { gte, lt } },
    });
    const spentMicros = agg._sum.costUsdMicros ?? 0n;
    // Từ 80% trở lên, so bằng số nguyên: spent / budget >= 8 / 10.
    if (spentMicros * 10n < budgetMicros * 8n) return;

    const claim = await this.claim(month, spentMicros, budgetMicros);
    if (claim === 'sent') this.sentMonth = month; // vd. vừa khởi động lại: từ giờ tới hết tháng không truy vấn nữa
    if (claim !== 'claimed') return;

    // Số buổi trong tháng (tính cả buổi đã xóa); cột day là DATE theo giờ VN.
    const sessions = await this.prisma.practiceDailyUsage.aggregate({
      _sum: { count: true },
      where: { day: { gte: new Date(`${month}T00:00:00Z`), lt: new Date(`${nextMonthKey(month)}T00:00:00Z`) } },
    });
    try {
      const sending = this.mail.sendBudgetAlert(adminEmail, {
        month,
        spentMicros,
        budgetMicros,
        sessionCount: sessions._sum.count ?? 0,
        at: now,
      });
      await withTimeout(sending, this.config.sendTimeoutMs);
    } catch (err) {
      // Không ném ra ngoài: lời gọi AI không được hỏng vì email. sent_at để null, sau 5 phút sẽ giành lại và gửi lại.
      // Log chỉ có tháng và lý do lỗi, không có nội dung thư.
      this.logger.error(`Gửi cảnh báo chi phí AI tháng ${month} thất bại: ${errorTag(err)}`);
      return;
    }
    if (await this.markSent(month)) this.sentMonth = month;
  }

  /**
   * Giành quyền gửi cảnh báo của tháng; true = tiến trình này được gửi.
   * 1. Chưa có dòng của tháng → chèn dòng "đang giành" (sent_at null). Nhiều yêu cầu cùng lúc: khóa chính chỉ cho một dòng chèn được.
   * 2. Có dòng chưa gửi xong và đã giành quá 5 phút (người giành trước lỗi hoặc tắt giữa chừng) → giành lại.
   *    Một câu UPDATE có điều kiện: Postgres khóa dòng nên chỉ một tiến trình giành lại được.
   * 3. Còn lại (đang có người gửi, hoặc đã gửi xong) → false.
   */
  async claim(month: string, spentMicros: bigint, budgetMicros: bigint): Promise<ClaimResult> {
    assertMonthKey(month);
    const inserted = await this.prisma.$queryRaw<{ month: Date }[]>`
      INSERT INTO budget_alerts (month, claimed_at, sent_at, spent_usd_micros, budget_usd_micros)
      VALUES (${month}::date, now(), NULL, ${spentMicros}, ${budgetMicros})
      ON CONFLICT (month) DO NOTHING
      RETURNING month`;
    if (inserted.length > 0) return 'claimed';

    const reclaimed = await this.prisma.$queryRaw<{ month: Date }[]>`
      UPDATE budget_alerts
      SET claimed_at = now(), spent_usd_micros = ${spentMicros}, budget_usd_micros = ${budgetMicros}
      WHERE month = ${month}::date AND sent_at IS NULL AND claimed_at < now() - interval '5 minutes'
      RETURNING month`;
    if (reclaimed.length > 0) return 'claimed';

    const row = await this.prisma.$queryRaw<{ sent: boolean }[]>`
      SELECT sent_at IS NOT NULL AS sent FROM budget_alerts WHERE month = ${month}::date`;
    return row[0]?.sent ? 'sent' : 'busy';
  }

  /** Đánh dấu đã gửi xong cảnh báo của tháng. false = không có dòng của tháng (gọi sai tháng), không được coi là đã gửi. */
  async markSent(month: string): Promise<boolean> {
    assertMonthKey(month);
    const updated = await this.prisma.$executeRaw`UPDATE budget_alerts SET sent_at = now() WHERE month = ${month}::date`;
    return updated > 0;
  }
}
