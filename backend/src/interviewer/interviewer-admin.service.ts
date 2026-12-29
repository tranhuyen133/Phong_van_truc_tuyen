import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { recordAdminAction } from '../audit/audit-log.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { maskEmail } from './mask-email.js';

export interface InterviewerDto {
  id: string;
  name: string;
  emailMasked: string;
}

const toDto = (u: { id: string; name: string; email: string }): InterviewerDto => ({ id: u.id, name: u.name, emailMasked: maskEmail(u.email) });

/**
 * Spec khong-gian-phong-van-vien: ADMIN cấp và thu hồi vai trò INTERVIEWER. Chỉ đổi giữa JOB_SEEKER và INTERVIEWER,
 * không bao giờ đụng tài khoản ADMIN; mỗi lần đổi ghi nhật ký trong cùng transaction.
 */
@Injectable()
export class InterviewerAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<InterviewerDto[]> {
    const users = await this.prisma.user.findMany({
      where: { role: 'INTERVIEWER' },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true, email: true },
    });
    return users.map(toDto);
  }

  async grant(adminId: string, email: string): Promise<InterviewerDto> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, role: true, emailVerifiedAt: true },
    });
    if (!user) throw new NotFoundException('Không tìm thấy tài khoản có email này.');
    if (user.role === 'ADMIN') throw new ConflictException('Tài khoản quản trị không chuyển thành phỏng vấn viên được.');
    if (!user.emailVerifiedAt) throw new BadRequestException('Tài khoản chưa xác minh email nên chưa cấp được.');
    await this.change(adminId, user.id, 'JOB_SEEKER', 'INTERVIEWER');
    return toDto(user);
  }

  async revoke(adminId: string, id: string): Promise<void> {
    const changed = await this.change(adminId, id, 'INTERVIEWER', 'JOB_SEEKER');
    if (!changed) throw new NotFoundException('Không tìm thấy phỏng vấn viên này.');
  }

  /** Đổi có điều kiện trên vai trò hiện tại: hai yêu cầu cùng lúc chỉ một cái đổi và ghi nhật ký. */
  private change(adminId: string, id: string, from: 'JOB_SEEKER' | 'INTERVIEWER', to: 'JOB_SEEKER' | 'INTERVIEWER'): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.user.updateMany({ where: { id, role: from }, data: { role: to, interviewerSince: to === 'INTERVIEWER' ? new Date() : null } });
      if (count === 0) return false;
      await recordAdminAction(tx, { actorId: adminId, action: 'USER_ROLE_CHANGE', targetType: 'USER', targetId: id });
      return true;
    });
  }
}
