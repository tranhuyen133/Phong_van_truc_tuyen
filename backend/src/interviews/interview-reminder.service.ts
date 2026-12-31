import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export const REMIND_BEFORE_MS = 15 * 60_000;

/** Nhắc mọi người tham gia khi buổi còn 15 phút (spec trang-thai-va-thong-bao). */
@Injectable()
export class InterviewReminderService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Ghi INTERVIEW_SOON cho các buổi chưa bắt đầu và còn tối đa 15 phút. Gọi lại không nhân đôi (khóa duy nhất của bảng),
   * nên máy chủ tắt một lúc thì lần chạy sau vẫn nhắc kịp nếu buổi chưa bắt đầu. Trả số thông báo mới.
   */
  async remind(now: Date): Promise<number> {
    const soon = await this.prisma.interview.findMany({
      where: { startsAt: { gt: now, lte: new Date(now.getTime() + REMIND_BEFORE_MS) } },
      select: { id: true },
    });
    if (soon.length === 0) return 0;
    const ids = soon.map((i) => i.id);
    return this.prisma.$transaction(async (tx) => {
      // Giữ các buổi tới khi ghi xong: xóa ứng viên cùng lúc phải đợi, rồi mới dọn thông báo, nên không sót dòng mồ côi.
      await tx.$queryRaw`SELECT id FROM interviews WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR KEY SHARE`;
      const people = await tx.interviewParticipant.findMany({
        where: { interviewId: { in: ids }, user: { role: 'INTERVIEWER' } },
        select: { interviewId: true, userId: true },
      });
      const { count } = await tx.notification.createMany({
        data: people.map((p) => ({ userId: p.userId, type: 'INTERVIEW_SOON' as const, targetId: p.interviewId })),
        skipDuplicates: true,
      });
      return count;
    });
  }
}
