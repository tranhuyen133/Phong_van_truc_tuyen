import { ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { AiService } from '../ai/ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CoverLetterOptions } from './cover-letter.js';
import { CvAiQuotaService, type CvAiQuota } from './cv-ai-quota.service.js';
import { EMPTY_EXTRACTED, parseExtracted, resumeSnapshot } from './resume-text.js';

export interface CoverLetterDto {
  letter: string;
  quota: CvAiQuota;
}

/**
 * FR-41: AI viết nháp thư xin việc từ CV đã lưu và JD. Không lưu thư.
 * Thứ tự: CV của mình (404) → đã lưu (409) → AI tắt/chạm trần (503, chưa trừ lượt) → trừ lượt chung với FR-40 (429)
 * → gọi AI (lỗi thì trả lượt).
 */
@Injectable()
export class CoverLetterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly quotas: CvAiQuotaService,
  ) {}

  async create(userId: string, resumeId: string, jdText: string, opts: CoverLetterOptions): Promise<CoverLetterDto> {
    const cv = await this.prisma.resume.findFirst({ where: { id: resumeId, userId }, select: { extracted: true, confirmedAt: true } });
    if (!cv) throw new NotFoundException('Không tìm thấy CV.');
    if (!cv.confirmedAt) throw new ConflictException('Bạn cần kiểm tra và lưu CV trước khi viết thư.');
    // Bản chép từ phần đã tách (người dùng đã kiểm), như FR-39: không có họ tên, liên hệ.
    const snapshot = resumeSnapshot(parseExtracted(cv.extracted) ?? EMPTY_EXTRACTED);

    this.ai.assertEnabled();
    if (await this.ai.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng tính năng AI vì đã dùng hết ngân sách tháng này.');
    }
    const limit = await this.quotas.limitFor(userId);
    const day = await this.quotas.reserve(userId, limit);
    if (!day) {
      throw new HttpException(
        `Bạn đã dùng hết ${limit} lượt AI cho CV hôm nay (góp ý CV và thư xin việc dùng chung). Quay lại sau 0h nhé.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    let letter: string;
    try {
      letter = await this.ai.writeCoverLetter({ snapshot, jdText, ...opts }, { userId, sessionId: null });
    } catch (e) {
      await this.quotas.release(userId, day);
      throw e;
    }
    return { letter, quota: await this.quotas.quota(userId) };
  }
}
