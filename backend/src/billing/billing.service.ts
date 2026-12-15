import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export const PRO_PLAN = 'PRO_30';

/** Spec goi-tra-phi: gói đang hiệu lực của người dùng và hạn mức ngày theo gói. */
@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  /** Lượt miễn phí: FR-05, cấu hình bằng biến môi trường. */
  private get freeDailyLimit(): number {
    return Number(process.env.PRACTICE_DAILY_LIMIT ?? 3);
  }

  /** Pro còn hiệu lực khi pro_until > bây giờ. */
  isPro(proUntil: Date | null, now = new Date()): boolean {
    return proUntil !== null && proUntil.getTime() > now.getTime();
  }

  /** Hạn mức ngày lúc gọi: Pro → `plans.daily_limit` của PRO_30 (dữ liệu cấu hình), ngược lại lượt miễn phí. */
  async dailyLimitFor(userId: string): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true } });
    if (!user || !this.isPro(user.proUntil)) return this.freeDailyLimit;
    const plan = await this.prisma.plan.findUnique({ where: { code: PRO_PLAN }, select: { dailyLimit: true } });
    return plan?.dailyLimit ?? this.freeDailyLimit;
  }
}
