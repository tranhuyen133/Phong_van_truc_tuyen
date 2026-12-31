import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BillingService } from '../billing/billing.service.js';
import { vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** FR-40, FR-41: hạn mức lượt AI cho CV mỗi ngày (giờ VN), dùng chung cho góp ý CV và thư xin việc. */
export const CV_AI_FREE_DAILY = 2;
export const CV_AI_PRO_DAILY = 10;
/** Spec cv-day-du: lượt viết lại một đoạn/câu, đếm riêng vì rẻ và hay bấm nhiều lần. */
export const CV_REWRITE_FREE_DAILY = 10;
export const CV_REWRITE_PRO_DAILY = 50;

/** AI: chấm CV và tạo thư. REWRITE: viết lại một đoạn. */
export type CvQuotaKind = 'AI' | 'REWRITE';
const LIMITS: Record<CvQuotaKind, { free: number; pro: number }> = {
  AI: { free: CV_AI_FREE_DAILY, pro: CV_AI_PRO_DAILY },
  REWRITE: { free: CV_REWRITE_FREE_DAILY, pro: CV_REWRITE_PRO_DAILY },
};
/** Cột đếm của từng loại. Hằng số trong mã nguồn, không bao giờ lấy từ dữ liệu người dùng (đưa thẳng vào SQL). */
const COLUMN: Record<CvQuotaKind, Prisma.Sql> = { AI: Prisma.raw('count'), REWRITE: Prisma.raw('rewrite_count') };

export interface CvAiQuota {
  limit: number;
  usedToday: number;
  remaining: number;
}

/** Bộ đếm `resume_ai_daily_usage`: trừ lượt trước khi gọi AI, trả lượt khi AI lỗi. */
@Injectable()
export class CvAiQuotaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
  ) {}

  async quota(userId: string, kind: CvQuotaKind = 'AI'): Promise<CvAiQuota> {
    const row = await this.prisma.resumeAiDailyUsage.findUnique({
      where: { userId_day: { userId, day: new Date(`${vnDay()}T00:00:00.000Z`) } },
      select: { count: true, rewriteCount: true },
    });
    const usedToday = (kind === 'AI' ? row?.count : row?.rewriteCount) ?? 0;
    const limit = await this.limitFor(userId, kind);
    return { limit, usedToday, remaining: Math.max(0, limit - usedToday) };
  }

  async limitFor(userId: string, kind: CvQuotaKind = 'AI'): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true } });
    return user && this.billing.isPro(user.proUntil) ? LIMITS[kind].pro : LIMITS[kind].free;
  }

  /** Trừ một lượt bằng một câu lệnh (như practice_daily_usage): đủ `limit` thì không tăng, trả null. */
  async reserve(userId: string, limit: number, kind: CvQuotaKind = 'AI'): Promise<string | null> {
    const day = vnDay();
    const col = COLUMN[kind];
    const rows = await this.prisma.$queryRaw<{ day: Date }[]>`
      INSERT INTO resume_ai_daily_usage (user_id, day, ${col})
      VALUES (${userId}::uuid, ${day}::date, 1)
      ON CONFLICT (user_id, day) DO UPDATE SET ${col} = resume_ai_daily_usage.${col} + 1
        WHERE resume_ai_daily_usage.${col} < ${limit}
      RETURNING day`;
    return rows.length > 0 ? day : null;
  }

  /** Trả lượt cho đúng ngày đã trừ (có thể đã qua 0h). */
  async release(userId: string, day: string, kind: CvQuotaKind = 'AI'): Promise<void> {
    const col = COLUMN[kind];
    await this.prisma.$executeRaw`
      UPDATE resume_ai_daily_usage SET ${col} = ${col} - 1
      WHERE user_id = ${userId}::uuid AND day = ${day}::date AND ${col} > 0`;
  }
}
