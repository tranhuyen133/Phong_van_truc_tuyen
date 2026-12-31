import { HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service.js';
import { BillingService } from '../billing/billing.service.js';
import { vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ReviewResult } from './review-result.js';

/** FR-40: hạn mức lượt AI cho CV mỗi ngày (giờ VN), dùng chung với FR-41. */
export const CV_AI_FREE_DAILY = 2;
export const CV_AI_PRO_DAILY = 10;
/** Số lần góp ý trả về trong danh sách (mới nhất trước). */
export const REVIEW_LIST_LIMIT = 10;

export interface CvAiQuota {
  limit: number;
  usedToday: number;
  remaining: number;
}

export interface ResumeReviewDto extends ReviewResult {
  id: string;
  jdText: string | null;
  createdAt: Date;
}

/**
 * FR-40: AI góp ý CV. Thứ tự: CV của mình (404) → AI tắt/chạm trần (503, chưa trừ lượt) → trừ lượt (429) → gọi AI
 * (lỗi thì trả lượt) → lưu. Mọi truy vấn lọc theo người đang đăng nhập.
 */
@Injectable()
export class ResumeReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly billing: BillingService,
  ) {}

  async create(userId: string, resumeId: string, jdText: string | undefined): Promise<ResumeReviewDto> {
    const resume = await this.ownResume(userId, resumeId);
    const jd = jdText ? jdText : null;

    this.ai.assertEnabled();
    if (await this.ai.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng tính năng AI vì đã dùng hết ngân sách tháng này.');
    }
    const limit = await this.limitFor(userId);
    const day = await this.reserve(userId, limit);
    if (!day) {
      throw new HttpException(`Bạn đã dùng hết ${limit} lượt góp ý CV hôm nay. Quay lại sau 0h nhé.`, HttpStatus.TOO_MANY_REQUESTS);
    }

    let result: ReviewResult;
    let row;
    try {
      result = await this.ai.reviewResume(resume.text, jd, { userId, sessionId: null });
      row = await this.prisma.resumeReview.create({
        data: { resumeId, userId, jdText: jd, result: result as unknown as Prisma.InputJsonValue },
      });
    } catch (e) {
      // AI lỗi, sai khung hoặc không lưu được: không mất lượt.
      await this.release(userId, day);
      throw e;
    }
    return { id: row.id, jdText: row.jdText, createdAt: row.createdAt, ...result };
  }

  async list(userId: string, resumeId: string): Promise<{ items: ResumeReviewDto[]; quota: CvAiQuota }> {
    await this.ownResume(userId, resumeId);
    const rows = await this.prisma.resumeReview.findMany({
      where: { resumeId, userId },
      orderBy: { createdAt: 'desc' },
      take: REVIEW_LIST_LIMIT,
    });
    const items = rows.map((r) => {
      const result = r.result as unknown as ReviewResult;
      return { id: r.id, jdText: r.jdText, createdAt: r.createdAt, summary: result.summary, items: result.items };
    });
    return { items, quota: await this.quota(userId) };
  }

  async quota(userId: string): Promise<CvAiQuota> {
    const row = await this.prisma.resumeAiDailyUsage.findUnique({
      where: { userId_day: { userId, day: new Date(`${vnDay()}T00:00:00.000Z`) } },
      select: { count: true },
    });
    const usedToday = row?.count ?? 0;
    const limit = await this.limitFor(userId);
    return { limit, usedToday, remaining: Math.max(0, limit - usedToday) };
  }

  private async limitFor(userId: string): Promise<number> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { proUntil: true } });
    return user && this.billing.isPro(user.proUntil) ? CV_AI_PRO_DAILY : CV_AI_FREE_DAILY;
  }

  private async ownResume(userId: string, resumeId: string): Promise<{ text: string }> {
    const resume = await this.prisma.resume.findFirst({ where: { id: resumeId, userId }, select: { text: true } });
    if (!resume) throw new NotFoundException('Không tìm thấy CV.');
    return resume;
  }

  /** Trừ một lượt bằng một câu lệnh (như practice_daily_usage): đủ `limit` thì không tăng, trả null. */
  private async reserve(userId: string, limit: number): Promise<string | null> {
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
  private async release(userId: string, day: string): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE resume_ai_daily_usage SET count = count - 1
      WHERE user_id = ${userId}::uuid AND day = ${day}::date AND count > 0`;
  }
}
