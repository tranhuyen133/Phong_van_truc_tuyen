import { Injectable } from '@nestjs/common';
import { BillingService } from '../billing/billing.service.js';
import { vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** FR-40, FR-41: hạn mức lượt AI cho CV mỗi ngày (giờ VN), dùng chung cho góp ý CV và thư xin việc. */
export const CV_AI_FREE_DAILY = 10;
export const CV_AI_PRO_DAILY = 10;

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

  async quota(userId: string): Promise<CvAiQuota> {
    const row = await this.prisma.resumeAiDailyUsage.findUnique({
      where: { userId_day: { userId, day: new Date(`${vnDay()}T00:00:00.000Z`) } },
      select: { count: true },
    });
    const usedToday = row?.count ?? 0;
    const limit = await this.limitFor(userId);
    return { limit, usedToday, remaining: Math.max(0, limit - usedToday) };
  }

  async limitFor(userId: string): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true } });
    return user && this.billing.isPro(user.proUntil) ? CV_AI_PRO_DAILY : CV_AI_FREE_DAILY;
  }

  /** Trừ một lượt bằng một câu lệnh (như practice_daily_usage): đủ `limit` thì không tăng, trả null. */
  async reserve(userId: string, limit: number): Promise<string | null> {
    const day = vnDay();
    const rows = await this.prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO resume_ai_daily_usage (user_id, day, count)
      VALUES (${userId}::uuid, ${day}::date, 1)
      ON CONFLICT (user_id, day) DO UPDATE SET count = resume_ai_daily_usage.count + 1
        WHERE resume_ai_daily_usage.count < ${limit}
      RETURNING count`;
    return rows.length > 0 ? day : null;
  }

  /** Trả lượt cho đúng ngày đã trừ (có thể đã qua 0h). */
  async release(userId: string, day: string): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE resume_ai_daily_usage SET count = count - 1
      WHERE user_id = ${userId}::uuid AND day = ${day}::date AND count > 0`;
  }
}
