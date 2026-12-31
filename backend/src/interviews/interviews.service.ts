import { BadRequestException, ConflictException, HttpException, HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, type InterviewInviteState, type InterviewRole } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { hashToken } from '../auth/email-token.service.js';
import { MailService } from '../mail/mail.service.js';
import { notificationWrite } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { InviteLimiter } from '../workspace/invite-limiter.js';
import { WORKSPACE_ID } from '../workspace/workspace.service.js';
import { candidateSearchText } from './candidates.service.js';
import { dayRange } from './day-range.js';
import { interviewIcs } from './ics.js';
import type { CreateInterviewDto, InterviewQueryDto } from './interviews.dto.js';

export const MAX_PARTICIPANTS = 6;
export const MAX_AHEAD_DAYS = 365;
export const MAX_LIST_DAYS = 31;
/** Khóa chung cho mọi thao tác đặt lịch: kiểm trùng rồi ghi là một bước, hai yêu cầu cùng lúc không lọt cả hai. */
const LOCK_KEY = 72_616_002;
const MIN_MS = 60_000;
const LONGEST_MS = 90 * MIN_MS;

export type InterviewStatus = 'SCHEDULED' | 'ONGOING' | 'ENDED';
export interface ParticipantView {
  id: string;
  name: string;
  role: InterviewRole;
}
export interface Criterion {
  name: string;
  required: boolean;
  levels: string[];
}
type Tx = Prisma.TransactionClient;

const ROLE_ORDER: InterviewRole[] = ['HOST', 'INTERVIEWER', 'OBSERVER'];
const endOf = (i: { startsAt: Date; durationMin: number }) => new Date(i.startsAt.getTime() + i.durationMin * MIN_MS);

export function interviewStatus(i: { startsAt: Date; durationMin: number }, now: Date): InterviewStatus {
  if (now < i.startsAt) return 'SCHEDULED';
  return now < endOf(i) ? 'ONGOING' : 'ENDED';
}

const PEOPLE = { select: { role: true, user: { select: { id: true, name: true, email: true } } } } satisfies Prisma.Interview$participantsArgs;
type Person = Prisma.InterviewParticipantGetPayload<typeof PEOPLE>;

const people = (rows: Person[]): ParticipantView[] =>
  rows
    .map((p) => ({ id: p.user.id, name: p.user.name, role: p.role }))
    .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name, 'vi'));
/** Quan sát viên không nêu tên với ứng viên trong email và trang lời mời. */
const interviewerNames = (rows: Person[]) => people(rows).filter((p) => p.role !== 'OBSERVER').map((p) => p.name);

const MAIL_INCLUDE = { candidate: true, participants: PEOPLE } satisfies Prisma.InterviewInclude;
type MailRow = Prisma.InterviewGetPayload<{ include: typeof MAIL_INCLUDE }>;

/** Spec khong-gian-phong-van-vien, giai đoạn 2: tạo buổi, xem buổi, lời mời ứng viên. */
@Injectable()
export class InterviewsService {
  private readonly logger = new Logger(InterviewsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly limiter: InviteLimiter,
  ) {}

  colleagues(userId: string): Promise<{ id: string; name: string }[]> {
    return this.prisma.user.findMany({
      where: { role: 'INTERVIEWER', id: { not: userId } },
      select: { id: true, name: true },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async templates(): Promise<{ id: string; name: string; isDefault: boolean; criteriaCount: number }[]> {
    const rows = await this.prisma.scorecardTemplate.findMany({
      select: { id: true, name: true, isDefault: true, _count: { select: { criteria: true } } },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }, { name: 'asc' }],
    });
    return rows.map((t) => ({ id: t.id, name: t.name, isDefault: t.isDefault, criteriaCount: t._count.criteria }));
  }

  /** Số buổi phỏng vấn dùng từng đề, để cộng vào "Số lần dùng". */
  async questionUses(): Promise<Map<string, number>> {
    const rows = await this.prisma.interviewQuestion.groupBy({ by: ['questionId'], _count: { _all: true } });
    return new Map(rows.map((r) => [r.questionId, r._count._all]));
  }

  async list(q: InterviewQueryDto, now = new Date()) {
    const range = dayRange(q.from, q.to, MAX_LIST_DAYS);
    const rows = await this.prisma.interview.findMany({
      where: { ...(range ? { startsAt: range } : {}), ...(q.userId ? { participants: { some: { userId: q.userId } } } : {}) },
      include: { candidate: { select: { name: true } }, participants: PEOPLE, invite: { select: { state: true } }, _count: { select: { questions: true } } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
    return rows.map((i) => ({
      id: i.id,
      title: i.title,
      position: i.position,
      startsAt: i.startsAt,
      durationMin: i.durationMin,
      status: interviewStatus(i, now),
      candidateName: i.candidate.name,
      meetingUrl: i.meetingUrl,
      questionCount: i._count.questions,
      inviteState: i.invite?.state ?? null,
      participants: people(i.participants),
    }));
  }

  async detail(id: string, now = new Date()) {
    const i = await this.prisma.interview.findUnique({
      where: { id },
      include: {
        candidate: true,
        participants: PEOPLE,
        questions: { orderBy: { position: 'asc' }, select: { question: { select: { id: true, title: true, difficulty: true, tags: true } } } },
        invite: { select: { state: true, sentAt: true, respondedAt: true } },
      },
    });
    if (!i) throw this.missing();
    const others = await this.prisma.interview.findMany({
      where: { candidateId: i.candidateId, id: { not: id } },
      select: { id: true, title: true, startsAt: true, durationMin: true },
      orderBy: { startsAt: 'desc' },
      take: 20,
    });
    const { candidate: c } = i;
    return {
      id: i.id,
      title: i.title,
      position: i.position,
      startsAt: i.startsAt,
      durationMin: i.durationMin,
      status: interviewStatus(i, now),
      meetingUrl: i.meetingUrl,
      note: i.note,
      scorecardName: i.scorecardName,
      criteria: i.criteria as unknown as Criterion[],
      candidate: { id: c.id, name: c.name, email: c.email, position: c.position, yearsExperience: c.yearsExperience, skills: c.skills },
      participants: people(i.participants),
      questions: i.questions.map((q) => q.question),
      invite: i.invite,
      others: others.map((o) => ({ id: o.id, title: o.title, startsAt: o.startsAt, status: interviewStatus(o, now) })),
    };
  }

  async create(userId: string, dto: CreateInterviewDto): Promise<{ id: string; emailSent: boolean }> {
    const startsAt = new Date(dto.startsAt);
    this.checkTime(startsAt);
    const { interviewerIds, observerIds, questionIds } = dto;
    const busyIds = [userId, ...interviewerIds];
    const everyone = [...busyIds, ...observerIds];
    if (new Set(everyone).size < everyone.length) throw new BadRequestException('Có người bị chọn hai lần.');
    if (everyone.length > MAX_PARTICIPANTS) throw new BadRequestException(`Mỗi buổi tối đa ${MAX_PARTICIPANTS} người, tính cả bạn.`);

    const token = this.newToken();
    const id = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_KEY})`;
      if ((await tx.user.count({ where: { id: { in: everyone }, role: 'INTERVIEWER' } })) < everyone.length) {
        throw new BadRequestException('Có người không còn là phỏng vấn viên. Hãy tải lại trang và chọn lại.');
      }
      if ((await tx.question.count({ where: { id: { in: questionIds } } })) < questionIds.length) throw new BadRequestException('Có đề không tồn tại.');
      const template = await tx.scorecardTemplate.findUnique({
        where: { id: dto.scorecardTemplateId },
        include: { criteria: { orderBy: { position: 'asc' } } },
      });
      if (!template) throw new BadRequestException('Mẫu scorecard không còn. Hãy chọn mẫu khác.');
      await this.checkBusy(tx, busyIds, startsAt, dto.durationMin);
      this.takeQuota(userId);

      const { name, email } = dto.candidate;
      const candidate = await tx.candidate.upsert({
        where: { email },
        update: {},
        create: { name, email, position: dto.position, searchText: candidateSearchText(name, email), createdById: userId },
        select: { id: true },
      });
      const criteria = template.criteria.map((c) => ({ name: c.name, required: c.required, levels: [c.level1, c.level2, c.level3, c.level4] }));
      const row = await tx.interview.create({
        data: {
          candidateId: candidate.id,
          title: dto.title,
          position: dto.position,
          startsAt,
          durationMin: dto.durationMin,
          meetingUrl: dto.meetingUrl,
          note: dto.note || null,
          scorecardName: template.name,
          criteria,
          createdById: userId,
          participants: {
            create: [
              { userId, role: 'HOST' },
              ...interviewerIds.map((u) => ({ userId: u, role: 'INTERVIEWER' as const })),
              ...observerIds.map((u) => ({ userId: u, role: 'OBSERVER' as const })),
            ],
          },
          questions: { create: questionIds.map((questionId, position) => ({ questionId, position })) },
          invite: { create: { tokenHash: hashToken(token), expiresAt: endOf({ startsAt, durationMin: dto.durationMin }) } },
        },
        select: { id: true },
      });
      const others = everyone.filter((u) => u !== userId);
      await tx.notification.createMany({ data: others.map((u) => ({ userId: u, type: 'INTERVIEW_ASSIGNED' as const, targetId: row.id })) });
      return row.id;
    });
    // Gửi sau khi ghi xong: email lỗi thì buổi vẫn còn, gửi lại được.
    return { id, emailSent: await this.sendInvite(id, token) };
  }

  /** Token mới, link trong thư cũ hết dùng; câu trả lời đã có giữ nguyên. */
  async resend(userId: string, id: string): Promise<{ emailSent: boolean }> {
    const i = await this.prisma.interview.findUnique({ where: { id }, select: { startsAt: true, durationMin: true } });
    if (!i) throw this.missing();
    if (interviewStatus(i, new Date()) === 'ENDED') throw new ConflictException('Buổi đã kết thúc nên không gửi lời mời nữa.');
    this.takeQuota(userId);
    const token = this.newToken();
    const { count } = await this.prisma.interviewInvite.updateMany({
      where: { interviewId: id },
      data: { tokenHash: hashToken(token), expiresAt: endOf(i), sentAt: null },
    });
    if (count === 0) throw this.missing();
    return { emailSent: await this.sendInvite(id, token) };
  }

  /* ---------- Trang công khai của ứng viên ---------- */

  async inviteInfo(token: string, now = new Date()) {
    const [{ interview: i, state }, ws] = await Promise.all([this.findInvite(token, now), this.workspace()]);
    return {
      workspaceName: ws.name,
      hasLogo: ws.logoUpdatedAt !== null,
      retentionDays: ws.retentionDays,
      candidateName: i.candidate.name,
      title: i.title,
      startsAt: i.startsAt,
      durationMin: i.durationMin,
      meetingUrl: i.meetingUrl,
      interviewers: interviewerNames(i.participants),
      state,
      canRespond: now < i.startsAt,
    };
  }

  async respond(token: string, answer: 'ACCEPTED' | 'DECLINED', now = new Date()): Promise<{ state: InterviewInviteState }> {
    const { tokenHash, interview } = await this.findInvite(token, now);
    if (now >= interview.startsAt) throw new ConflictException('Buổi phỏng vấn đã bắt đầu nên không đổi câu trả lời được nữa.');
    const hostId = interview.participants.find((p) => p.role === 'HOST')?.user.id;
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.interviewInvite.updateMany({ where: { tokenHash }, data: { state: answer, respondedAt: now } });
      if (count === 0) throw this.inviteGone();
      // Khóa duy nhất của bảng: đổi ý qua lại cũng chỉ một thông báo mỗi loại.
      if (hostId) await notificationWrite(tx, hostId, answer === 'ACCEPTED' ? 'INVITE_ACCEPTED' : 'INVITE_DECLINED', interview.id);
    });
    return { state: answer };
  }

  async calendar(token: string, now = new Date()): Promise<string> {
    const { interview } = await this.findInvite(token, now);
    return this.ics(interview, (await this.workspace()).name, now);
  }

  /* ---------- Nội bộ ---------- */

  private checkTime(startsAt: Date): void {
    if (Number.isNaN(startsAt.getTime())) throw new BadRequestException('Giờ bắt đầu không hợp lệ.');
    const ahead = startsAt.getTime() - Date.now();
    if (ahead <= 0) throw new BadRequestException('Giờ bắt đầu phải ở tương lai.');
    if (ahead > MAX_AHEAD_DAYS * 24 * 60 * MIN_MS) throw new BadRequestException(`Chỉ đặt lịch trước tối đa ${MAX_AHEAD_DAYS} ngày.`);
  }

  /** Trùng khi [bắt đầu, kết thúc) chồng nhau; quan sát viên không tính. Gọi khi đã giữ khóa. */
  private async checkBusy(tx: Tx, userIds: string[], startsAt: Date, durationMin: number): Promise<void> {
    const end = endOf({ startsAt, durationMin });
    const near = await tx.interviewParticipant.findMany({
      where: {
        userId: { in: userIds },
        role: { not: 'OBSERVER' },
        interview: { startsAt: { lt: end, gt: new Date(startsAt.getTime() - LONGEST_MS) } },
      },
      select: { user: { select: { id: true, name: true } }, interview: { select: { startsAt: true, durationMin: true } } },
    });
    const busy = new Map(near.filter((p) => endOf(p.interview) > startsAt).map((p) => [p.user.id, p.user.name]));
    if (busy.size > 0) {
      throw new ConflictException({ code: 'SCHEDULE_CONFLICT', message: `Giờ này bị trùng lịch của ${[...busy.values()].join(', ')}.` });
    }
  }

  private async sendInvite(id: string, token: string): Promise<boolean> {
    const [i, ws] = await Promise.all([this.prisma.interview.findUnique({ where: { id }, include: MAIL_INCLUDE }), this.workspace()]);
    if (!i) return false;
    try {
      await this.mail.sendInterviewInvite(i.candidate.email, {
        workspaceName: ws.name,
        language: ws.language === 'en' ? 'en' : 'vi',
        retentionDays: ws.retentionDays,
        candidateName: i.candidate.name,
        title: i.title,
        startsAt: i.startsAt,
        durationMin: i.durationMin,
        interviewers: interviewerNames(i.participants),
        meetingUrl: i.meetingUrl,
        token,
        ics: this.ics(i, ws.name, new Date()),
        replyTo: i.participants.find((p) => p.role === 'HOST')?.user.email ?? null,
      });
    } catch (e) {
      // Không ghi email vào log (NFR-22).
      this.logger.error(`Gửi lời mời phỏng vấn ${id} lỗi: ${e instanceof Error ? e.name : 'không rõ'}`);
      return false;
    }
    await this.prisma.interviewInvite.updateMany({ where: { interviewId: id, tokenHash: hashToken(token) }, data: { sentAt: new Date() } });
    return true;
  }

  private ics(i: MailRow, workspaceName: string, stamp: Date): string {
    const host = i.participants.find((p) => p.role === 'HOST')?.user;
    return interviewIcs({
      id: i.id,
      sequence: 0,
      stamp,
      startsAt: i.startsAt,
      durationMin: i.durationMin,
      title: `${i.title} (${workspaceName})`,
      description: `Link họp: ${i.meetingUrl}`,
      url: i.meetingUrl,
      organizer: host ? { name: host.name, email: host.email } : null,
    });
  }

  private async findInvite(token: string, now: Date) {
    const invite = await this.prisma.interviewInvite.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { interview: { include: MAIL_INCLUDE } },
    });
    if (!invite || invite.expiresAt <= now) throw this.inviteGone();
    return invite;
  }

  private workspace() {
    return this.prisma.workspaceSettings.findUniqueOrThrow({
      where: { id: WORKSPACE_ID },
      select: { name: true, language: true, retentionDays: true, logoUpdatedAt: true },
    });
  }

  private takeQuota(userId: string): void {
    if (!this.limiter.take(userId, 1)) {
      throw new HttpException('Đã gửi quá 30 email mời trong một giờ. Vui lòng thử lại sau.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  private newToken = () => randomBytes(32).toString('base64url');
  private missing = () => new NotFoundException('Không tìm thấy buổi phỏng vấn.');
  private inviteGone = () => new NotFoundException('Lời mời không tồn tại hoặc đã hết hạn.');
}
