import { ConflictException, HttpException, HttpStatus, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { AiService } from '../ai/ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CoverLanguage, CoverLetterOptions, CoverTone } from './cover-letter.js';
import { hidePersonal, restorePersonal } from './cover-paragraph.js';
import { CvAiQuotaService, type CvAiQuota, type CvQuotaKind } from './cv-ai-quota.service.js';
import { EMPTY_CONTACT, parseContact } from './resume-contact.js';
import { EMPTY_EXTRACTED, parseExtracted, resumeSnapshot } from './resume-text.js';

export interface CoverLetterDto {
  letter: string;
  quota: CvAiQuota;
}

export interface RewrittenParagraphDto {
  paragraph: string;
  /** Lượt viết lại (đếm riêng với lượt chấm CV và tạo thư). */
  quota: CvAiQuota;
}

const OUT_OF_QUOTA: Record<CvQuotaKind, (limit: number) => string> = {
  AI: (n) => `Bạn đã dùng hết ${n} lượt AI cho CV hôm nay (góp ý CV và thư xin việc dùng chung). Quay lại sau 0h nhé.`,
  REWRITE: (n) => `Bạn đã dùng hết ${n} lượt viết lại hôm nay. Quay lại sau 0h nhé.`,
};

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
    const { snapshot } = await this.savedCv(userId, resumeId);
    const letter = await this.spend(userId, 'AI', () => this.ai.writeCoverLetter({ snapshot, jdText, ...opts }, { userId, sessionId: null }));
    return { letter, quota: await this.quotas.quota(userId) };
  }

  /**
   * Spec cv-day-du, mục 17–18: viết lại một đoạn. Họ tên, email, điện thoại, link trong đoạn được thay bằng chỗ trống trước khi
   * gửi AI, rồi điền lại vào kết quả. Không lưu gì.
   */
  async rewriteParagraph(
    userId: string,
    resumeId: string,
    input: { paragraph: string; jdText: string; language: CoverLanguage; tone: CoverTone },
  ): Promise<RewrittenParagraphDto> {
    const cv = await this.savedCv(userId, resumeId);
    const { text, hidden } = hidePersonal(input.paragraph, cv.names, cv.contact);
    const paragraph = await this.spend(userId, 'REWRITE', () =>
      this.ai.rewriteParagraph({ ...input, snapshot: cv.snapshot, paragraph: text }, hidden, { userId, sessionId: null }),
    );
    return { paragraph: restorePersonal(paragraph, hidden), quota: await this.quotas.quota(userId, 'REWRITE') };
  }

  private async savedCv(userId: string, resumeId: string) {
    const cv = await this.prisma.resume.findFirst({
      where: { id: resumeId, userId },
      select: { extracted: true, contact: true, confirmedAt: true, user: { select: { name: true } } },
    });
    if (!cv) throw new NotFoundException('Không tìm thấy CV.');
    if (!cv.confirmedAt) throw new ConflictException('Bạn cần kiểm tra và lưu CV trước khi viết thư.');
    const extracted = parseExtracted(cv.extracted) ?? EMPTY_EXTRACTED;
    return {
      // Bản chép từ phần đã tách (người dùng đã kiểm), như FR-39: không có họ tên, liên hệ.
      snapshot: resumeSnapshot(extracted),
      names: [extracted.fullName ?? '', cv.user.name],
      contact: parseContact(cv.contact) ?? EMPTY_CONTACT,
    };
  }

  /** AI tắt/chạm trần → 503 khi chưa trừ lượt; hết lượt → 429; gọi AI lỗi thì trả lượt. */
  private async spend<T>(userId: string, kind: CvQuotaKind, run: () => Promise<T>): Promise<T> {
    this.ai.assertEnabled();
    if (await this.ai.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng tính năng AI vì đã dùng hết ngân sách tháng này.');
    }
    const limit = await this.quotas.limitFor(userId, kind);
    const day = await this.quotas.reserve(userId, limit, kind);
    if (!day) {
      throw new HttpException(OUT_OF_QUOTA[kind](limit), HttpStatus.TOO_MANY_REQUESTS);
    }
    try {
      return await run();
    } catch (e) {
      await this.quotas.release(userId, day, kind);
      throw e;
    }
  }
}
