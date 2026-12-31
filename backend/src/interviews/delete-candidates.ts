import type { Prisma } from '@prisma/client';
import { INTERVIEW_NOTIFICATIONS } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

/**
 * Xóa hẳn ứng viên: buổi, người tham gia, đề và lời mời xóa theo khóa ngoại; thông báo chỉ giữ id buổi nên phải xóa tay.
 * `where` được kiểm lại lúc xóa. Khóa ứng viên trước để không ai kịp hẹn thêm buổi, và xóa thông báo sau cùng để gom cả dòng
 * vừa được ghi (ứng viên trả lời, việc nhắc giờ) trong lúc chờ khóa. Trả số ứng viên đã xóa.
 */
export function deleteCandidates(prisma: PrismaService, ids: string[], where: Prisma.CandidateWhereInput = {}): Promise<number> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM candidates WHERE id = ANY(${ids}::uuid[]) ORDER BY id FOR UPDATE`;
    const candidates = { id: { in: ids }, ...where };
    const interviews = await tx.interview.findMany({ where: { candidate: candidates }, select: { id: true } });
    const { count } = await tx.candidate.deleteMany({ where: candidates });
    if (interviews.length > 0) {
      await tx.notification.deleteMany({ where: { type: { in: INTERVIEW_NOTIFICATIONS }, targetId: { in: interviews.map((i) => i.id) } } });
    }
    return count;
  });
}
