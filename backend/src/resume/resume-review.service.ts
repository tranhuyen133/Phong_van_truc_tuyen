import { HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CvAiQuotaService, type CvAiQuota } from './cv-ai-quota.service.js';
import type { ReviewResult } from './review-result.js';

export { CV_AI_FREE_DAILY, CV_AI_PRO_DAILY, type CvAiQuota } from './cv-ai-quota.service.js';
/** Số lần góp ý trả về trong danh sách (mới nhất trước). */
export const REVIEW_LIST_LIMIT = 10;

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
    private readonly quotas: CvAiQuotaService,
  ) {}

  async create(userId: string, resumeId: string, jdText: string | undefined): Promise<ResumeReviewDto> {
    const resume = await this.ownResume(userId, resumeId);
    const jd = jdText ? jdText : null;

    this.ai.assertEnabled();
    if (await this.ai.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng tính năng AI vì đã dùng hết ngân sách tháng này.');
    }
    const limit = await this.quotas.limitFor(userId);
    const day = await this.quotas.reserve(userId, limit);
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
      await this.quotas.release(userId, day);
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
    return { items, quota: await this.quotas.quota(userId) };
  }

  private async ownResume(userId: string, resumeId: string): Promise<{ text: string }> {
    const resume = await this.prisma.resume.findFirst({ where: { id: resumeId, userId }, select: { text: true } });
    if (!resume) throw new NotFoundException('Không tìm thấy CV.');
    return resume;
  }
}
