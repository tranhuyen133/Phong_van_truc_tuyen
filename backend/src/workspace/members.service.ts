import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { recordAdminAction } from '../audit/audit-log.js';
import { hashToken } from '../auth/email-token.service.js';
import { maskEmail } from '../interviewer/mask-email.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { InviteLimiter } from './invite-limiter.js';
import { WorkspaceService } from './workspace.service.js';

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface MemberDto {
  id: string;
  name: string;
  emailMasked: string;
  role: 'ADMIN' | 'INTERVIEWER';
  /** null = cấp trước khi hệ thống ghi ngày tham gia. */
  joinedAt: Date | null;
}
export interface PendingInviteDto {
  id: string;
  emailMasked: string;
  expiresAt: Date;
  expired: boolean;
  /** false = gửi email chưa thành công, cần gửi lại. */
  sent: boolean;
}
export type InviteStatus = 'INVITED' | 'ALREADY_MEMBER' | 'ALREADY_INVITED' | 'WRONG_DOMAIN' | 'SEND_FAILED';
export interface InviteResult {
  email: string;
  status: InviteStatus;
}
export interface InviteInfo {
  workspaceName: string;
  hasLogo: boolean;
  emailMasked: string;
  expiresAt: Date;
}

/** Spec cai-dat-phong-van: mời phỏng vấn viên qua email. Token gốc chỉ nằm trong email, DB giữ bản băm. */
@Injectable()
export class MembersService {
  private readonly logger = new Logger(MembersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly workspace: WorkspaceService,
    private readonly limiter: InviteLimiter,
  ) {}

  async list(now = new Date()): Promise<{ members: MemberDto[]; invites: PendingInviteDto[] }> {
    const [users, invites] = await Promise.all([
      this.prisma.user.findMany({
        where: { role: { in: ['ADMIN', 'INTERVIEWER'] } },
        orderBy: [{ role: 'asc' }, { name: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, email: true, role: true, createdAt: true, interviewerSince: true },
      }),
      this.prisma.memberInvite.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);
    return {
      members: users.map((u) => ({
        id: u.id,
        name: u.name,
        emailMasked: maskEmail(u.email),
        role: u.role === 'ADMIN' ? 'ADMIN' : 'INTERVIEWER',
        joinedAt: u.role === 'ADMIN' ? u.createdAt : u.interviewerSince,
      })),
      invites: invites.map((i) => ({
        id: i.id,
        emailMasked: maskEmail(i.email),
        expiresAt: i.expiresAt,
        expired: i.expiresAt <= now,
        sent: i.sentAt !== null,
      })),
    };
  }

  async invite(adminId: string, input: string[]): Promise<{ results: InviteResult[] }> {
    const emails = [...new Set(input)];
    const [{ emailDomain }, members, pending] = await Promise.all([
      this.workspace.get(),
      this.prisma.user.findMany({ where: { email: { in: emails }, role: { in: ['ADMIN', 'INTERVIEWER'] } }, select: { email: true } }),
      this.prisma.memberInvite.findMany({ where: { email: { in: emails } }, select: { email: true } }),
    ]);
    const isMember = new Set(members.map((m) => m.email));
    const isPending = new Set(pending.map((p) => p.email));
    const checked = emails.map((email): { email: string; status: InviteStatus | null } => {
      if (isMember.has(email)) return { email, status: 'ALREADY_MEMBER' };
      if (emailDomain && !email.endsWith(`@${emailDomain}`)) return { email, status: 'WRONG_DOMAIN' };
      return { email, status: isPending.has(email) ? 'ALREADY_INVITED' : null };
    });
    this.takeQuota(adminId, checked.filter((c) => c.status === null).length);
    const results = await Promise.all(
      checked.map(async ({ email, status }): Promise<InviteResult> => ({ email, status: status ?? (await this.createAndSend(adminId, email)) })),
    );
    return { results };
  }

  /** Token mới, hạn mới; link trong thư cũ hết dùng được. */
  async resend(adminId: string, id: string): Promise<{ sent: boolean }> {
    if (!(await this.prisma.memberInvite.findUnique({ where: { id }, select: { id: true } }))) throw this.gone();
    this.takeQuota(adminId, 1);
    const token = this.newToken();
    const { count } = await this.prisma.memberInvite.updateMany({
      where: { id },
      data: { tokenHash: hashToken(token), expiresAt: new Date(Date.now() + INVITE_TTL_MS), sentAt: null },
    });
    if (count === 0) throw this.gone();
    const { email } = await this.prisma.memberInvite.findUniqueOrThrow({ where: { id }, select: { email: true } });
    return { sent: await this.send(id, email, token) };
  }

  async cancel(adminId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.memberInvite.deleteMany({ where: { id } });
      if (count === 0) throw this.gone();
      await recordAdminAction(tx, { actorId: adminId, action: 'MEMBER_INVITE_CANCEL', targetType: 'INVITE', targetId: id });
    });
  }

  async info(token: string): Promise<InviteInfo> {
    const [invite, ws] = await Promise.all([this.find(token), this.workspace.get()]);
    return { workspaceName: ws.name, hasLogo: ws.logoUpdatedAt !== null, emailMasked: maskEmail(invite.email), expiresAt: invite.expiresAt };
  }

  async accept(userId: string, token: string): Promise<void> {
    const invite = await this.find(token);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true, role: true, emailVerifiedAt: true } });
    if (user.email.toLowerCase() !== invite.email) {
      throw new ForbiddenException('Lời mời này gửi cho email khác. Hãy đăng nhập bằng đúng email được mời.');
    }
    if (!user.emailVerifiedAt) throw new ForbiddenException('Hãy xác minh email của tài khoản rồi mở lại link này.');
    if (user.role !== 'JOB_SEEKER') throw new ConflictException('Tài khoản này đã là thành viên.');
    await this.prisma.$transaction(async (tx) => {
      // Xóa lời mời trước: hai lần bấm cùng lúc thì chỉ một lần xóa được dòng và đi tiếp.
      const { count } = await tx.memberInvite.deleteMany({ where: { id: invite.id, tokenHash: invite.tokenHash } });
      if (count === 0) throw this.gone();
      const changed = await tx.user.updateMany({ where: { id: userId, role: 'JOB_SEEKER' }, data: { role: 'INTERVIEWER', interviewerSince: new Date() } });
      if (changed.count === 0) throw new ConflictException('Tài khoản này đã là thành viên.');
      await recordAdminAction(tx, { actorId: userId, action: 'USER_ROLE_CHANGE', targetType: 'USER', targetId: userId });
    });
  }

  private async createAndSend(adminId: string, email: string): Promise<InviteStatus> {
    const token = this.newToken();
    let id: string;
    try {
      id = await this.prisma.$transaction(async (tx) => {
        const row = await tx.memberInvite.create({
          data: { email, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + INVITE_TTL_MS), invitedById: adminId },
        });
        await recordAdminAction(tx, { actorId: adminId, action: 'MEMBER_INVITE', targetType: 'INVITE', targetId: row.id });
        return row.id;
      });
    } catch (e) {
      // Quản trị viên khác vừa mời đúng email này.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return 'ALREADY_INVITED';
      throw e;
    }
    return (await this.send(id, email, token)) ? 'INVITED' : 'SEND_FAILED';
  }

  private async send(id: string, email: string, token: string): Promise<boolean> {
    const ws = await this.workspace.get();
    try {
      await this.mail.sendMemberInvite(email, { workspaceName: ws.name, language: ws.language === 'en' ? 'en' : 'vi', token });
    } catch (e) {
      // Không ghi email vào log (NFR-22).
      this.logger.error(`Gửi lời mời ${id} lỗi: ${e instanceof Error ? e.name : 'không rõ'}`);
      return false;
    }
    await this.prisma.memberInvite.updateMany({ where: { id, tokenHash: hashToken(token) }, data: { sentAt: new Date() } });
    return true;
  }

  private async find(token: string) {
    const invite = await this.prisma.memberInvite.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!invite || invite.expiresAt <= new Date()) throw this.gone();
    return invite;
  }

  private takeQuota(adminId: string, n: number): void {
    if (n > 0 && !this.limiter.take(adminId, n)) {
      throw new HttpException('Đã gửi quá 30 email mời trong một giờ. Vui lòng thử lại sau.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  private newToken = () => randomBytes(32).toString('base64url');
  private gone = () => new NotFoundException('Lời mời không tồn tại, đã hết hạn hoặc đã dùng.');
}
