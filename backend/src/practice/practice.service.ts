import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma, type PracticeTurn, type TurnKind } from '@prisma/client';
import { AiService } from '../ai/ai.service.js';
import type { Rating, TranscriptLine, TurnAction } from '../ai/ai.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AnswerDto, CreateSessionDto } from './practice.dto.js';

const MAX_FOLLOW_UPS = 2;
const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000;
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface TurnDto {
  seq: number;
  speaker: 'AI' | 'USER';
  kind: TurnKind;
  questionIndex: number;
  text: string;
  createdAt: Date;
}

export interface SessionDetail {
  id: string;
  track: { id: string; slug: string; nameVi: string; nameEn: string };
  level: string;
  language: 'vi' | 'en';
  mainQuestionCount: number;
  hasJd: boolean;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
  currentQuestion: number;
  startedAt: Date;
  endedAt: Date | null;
  turns: TurnDto[];
}

export interface SessionSummary {
  id: string;
  trackName: string;
  level: string;
  language: 'vi' | 'en';
  mainQuestionCount: number;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
  startedAt: Date;
  endedAt: Date | null;
  averageScore: number | null;
}

export interface FeedbackDto {
  sessionId: string;
  trackName: string;
  level: string;
  ratings: (Rating & { name: string; description: string })[];
  averageScore: number;
  strengths: string[];
  improvements: string[];
  createdAt: Date;
}

export interface Quota {
  limit: number;
  usedToday: number;
  remaining: number;
}

/** 0h hôm nay theo giờ Việt Nam, đổi về UTC. */
function startOfTodayVn(now = new Date()): Date {
  const vn = new Date(now.getTime() + VN_OFFSET_MS);
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate()) - VN_OFFSET_MS);
}

const sessionInclude = {
  track: { select: { id: true, slug: true, nameVi: true, nameEn: true } },
  turns: { orderBy: { seq: 'asc' } },
} as const satisfies Prisma.PracticeSessionInclude;
type SessionRow = Prisma.PracticeSessionGetPayload<{ include: typeof sessionInclude }>;

function average(ratings: Rating[]): number {
  return Math.round((ratings.reduce((n, r) => n + r.score, 0) / ratings.length) * 10) / 10;
}

function toTranscript(turns: Pick<PracticeTurn, 'speaker' | 'kind' | 'text'>[]): TranscriptLine[] {
  return turns.map((t) => ({ speaker: t.speaker, kind: t.kind, text: t.text }));
}

@Injectable()
export class PracticeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
  ) {}

  private get dailyLimit(): number {
    return Number(process.env.PRACTICE_DAILY_LIMIT ?? 3);
  }

  async quota(userId: string): Promise<Quota> {
    const usedToday = await this.prisma.practiceSession.count({
      where: { userId, startedAt: { gte: startOfTodayVn() } },
    });
    const limit = this.dailyLimit;
    return { limit, usedToday, remaining: Math.max(0, limit - usedToday) };
  }

  async create(userId: string, dto: CreateSessionDto): Promise<SessionDetail> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { dataConsentAt: true, emailVerifiedAt: true },
    });
    // FR-01b: email phải thật, chống một người tạo nhiều tài khoản để đốt trần chi phí AI.
    if (!user?.emailVerifiedAt) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Bạn cần xác minh email trước khi bắt đầu buổi luyện.',
      });
    }
    if (!user.dataConsentAt) {
      throw new ForbiddenException('Bạn cần đồng ý cho xử lý dữ liệu trước khi bắt đầu buổi luyện.');
    }
    const track = await this.prisma.interviewTrack.findFirst({ where: { id: dto.trackId, active: true } });
    if (!track) throw new BadRequestException('Vị trí không tồn tại');
    if (!track.levels.includes(dto.level)) throw new BadRequestException('Cấp độ không hợp lệ cho vị trí này');

    const q = await this.quota(userId);
    if (q.remaining <= 0) {
      throw new HttpException(
        `Bạn đã dùng hết ${q.limit} buổi hôm nay. Quay lại sau 0h nhé.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (await this.ai.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng luyện tập vì đã dùng hết ngân sách AI tháng này.');
    }

    const session = await this.prisma.practiceSession.create({
      data: {
        userId,
        trackId: track.id,
        level: dto.level,
        language: dto.language,
        mainQuestionCount: dto.mainQuestionCount,
        jdText: dto.jdText || null,
      },
    });
    try {
      const first = await this.ai.nextTurn(
        {
          language: dto.language,
          trackName: dto.language === 'vi' ? track.nameVi : track.nameEn,
          level: dto.level,
          jdText: session.jdText,
          mainQuestionCount: dto.mainQuestionCount,
          questionIndex: 0,
          followUpsOnCurrent: 0,
          allowedActions: ['NEXT_QUESTION'],
          transcript: [],
        },
        { userId, sessionId: session.id },
      );
      await this.prisma.practiceTurn.create({
        data: { sessionId: session.id, seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: first.text },
      });
    } catch (e) {
      // Không có câu hỏi đầu tiên thì buổi vô nghĩa và không tính vào hạn mức.
      await this.prisma.aiUsage.updateMany({ where: { sessionId: session.id }, data: { sessionId: null } });
      await this.prisma.practiceSession.delete({ where: { id: session.id } });
      throw e;
    }
    return this.detail(userId, session.id);
  }

  async list(userId: string): Promise<SessionSummary[]> {
    const rows = await this.prisma.practiceSession.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      include: { track: { select: { nameVi: true, nameEn: true } }, feedback: { select: { ratings: true } } },
    });
    return rows.map((r) => ({
      id: r.id,
      trackName: r.language === 'vi' ? r.track.nameVi : r.track.nameEn,
      level: r.level,
      language: r.language,
      mainQuestionCount: r.mainQuestionCount,
      status: this.effectiveStatus(r),
      startedAt: r.startedAt,
      endedAt: r.endedAt,
      averageScore: r.feedback ? average(r.feedback.ratings as unknown as Rating[]) : null,
    }));
  }

  async detail(userId: string, id: string): Promise<SessionDetail> {
    return this.toDetail(await this.load(userId, id));
  }

  async answer(userId: string, id: string, dto: AnswerDto): Promise<SessionDetail> {
    const s = await this.loadInProgress(userId, id);
    const last = s.turns.at(-1);
    if (!last || last.speaker !== 'AI' || last.kind === 'CLOSING') {
      throw new ConflictException('Buổi đang chờ chấm điểm. Bấm "Kết thúc" để nhận nhận xét.');
    }
    const qi = last.questionIndex;
    const followUps = s.turns.filter((t) => t.kind === 'FOLLOW_UP' && t.questionIndex === qi).length;
    const allowed: TurnAction[] = [];
    if (followUps < MAX_FOLLOW_UPS) allowed.push('FOLLOW_UP');
    allowed.push(qi < s.mainQuestionCount ? 'NEXT_QUESTION' : 'CLOSE');

    const answerLine: TranscriptLine = { speaker: 'USER', kind: 'ANSWER', text: dto.text };
    // Gọi AI trước, lưu sau: AI lỗi thì không mất gì và gửi lại được.
    const next = await this.ai.nextTurn(
      {
        language: s.language,
        trackName: s.language === 'vi' ? s.track.nameVi : s.track.nameEn,
        level: s.level,
        jdText: s.jdText,
        mainQuestionCount: s.mainQuestionCount,
        questionIndex: qi,
        followUpsOnCurrent: followUps,
        allowedActions: allowed,
        transcript: [...toTranscript(s.turns), answerLine],
      },
      { userId, sessionId: s.id },
    );
    const kind: TurnKind = next.action === 'FOLLOW_UP' ? 'FOLLOW_UP' : next.action === 'CLOSE' ? 'CLOSING' : 'QUESTION';
    const nextQi = next.action === 'NEXT_QUESTION' ? qi + 1 : qi;
    try {
      await this.prisma.practiceTurn.createMany({
        data: [
          { sessionId: s.id, seq: last.seq + 1, speaker: 'USER', kind: 'ANSWER', questionIndex: qi, text: dto.text },
          { sessionId: s.id, seq: last.seq + 2, speaker: 'AI', kind, questionIndex: nextQi, text: next.text },
        ],
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Câu trả lời này đã được gửi.');
      }
      throw e;
    }
    if (next.action === 'CLOSE') await this.finish(userId, s.id);
    return this.detail(userId, s.id);
  }

  async end(userId: string, id: string): Promise<SessionDetail> {
    const s = await this.loadInProgress(userId, id);
    if (!s.turns.some((t) => t.speaker === 'USER')) {
      // Chưa trả lời câu nào: không chấm, không tốn tiền.
      await this.prisma.practiceSession.update({ where: { id }, data: { status: 'ABANDONED', endedAt: new Date() } });
    } else {
      await this.finish(userId, id);
    }
    return this.detail(userId, id);
  }

  async feedback(userId: string, id: string): Promise<FeedbackDto> {
    const s = await this.prisma.practiceSession.findFirst({
      where: { id, userId },
      include: { feedback: true, track: { include: { criteria: { orderBy: { sortOrder: 'asc' } } } } },
    });
    if (!s) throw new NotFoundException('Không tìm thấy buổi luyện');
    if (!s.feedback) throw new ConflictException('Buổi luyện chưa được chấm');
    const vi = s.language === 'vi';
    const ratings = (s.feedback.ratings as unknown as Rating[]).map((r) => {
      const c = s.track.criteria.find((x) => x.key === r.criterionKey);
      return { ...r, name: c ? (vi ? c.nameVi : c.nameEn) : r.criterionKey, description: c?.description ?? '' };
    });
    return {
      sessionId: s.id,
      trackName: vi ? s.track.nameVi : s.track.nameEn,
      level: s.level,
      ratings,
      averageScore: average(ratings),
      strengths: s.feedback.strengths,
      improvements: s.feedback.improvements,
      createdAt: s.feedback.createdAt,
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const found = await this.prisma.practiceSession.findFirst({ where: { id, userId }, select: { id: true } });
    if (!found) throw new NotFoundException('Không tìm thấy buổi luyện');
    await this.prisma.$transaction([
      this.prisma.aiUsage.updateMany({ where: { sessionId: id }, data: { sessionId: null } }),
      this.prisma.practiceSession.delete({ where: { id } }),
    ]);
  }

  async removeAll(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.aiUsage.updateMany({ where: { userId }, data: { sessionId: null } }),
      this.prisma.practiceSession.deleteMany({ where: { userId } }),
    ]);
  }

  // ===== nội bộ =====

  private async finish(userId: string, id: string): Promise<void> {
    const s = await this.prisma.practiceSession.findFirstOrThrow({
      where: { id, userId },
      include: { turns: { orderBy: { seq: 'asc' } }, track: { include: { criteria: { orderBy: { sortOrder: 'asc' } } } } },
    });
    const vi = s.language === 'vi';
    const result = await this.ai.scoreSession(
      {
        language: s.language,
        trackName: vi ? s.track.nameVi : s.track.nameEn,
        level: s.level,
        jdText: s.jdText,
        criteria: s.track.criteria.map((c) => ({ key: c.key, name: vi ? c.nameVi : c.nameEn, description: c.description })),
        transcript: toTranscript(s.turns),
      },
      { userId, sessionId: id },
    );
    await this.prisma.$transaction([
      this.prisma.practiceFeedback.create({
        data: {
          sessionId: id,
          ratings: result.ratings as unknown as Prisma.InputJsonValue,
          strengths: result.strengths,
          improvements: result.improvements,
        },
      }),
      this.prisma.practiceSession.update({ where: { id }, data: { status: 'COMPLETED', endedAt: new Date() } }),
    ]);
  }

  private async load(userId: string, id: string): Promise<SessionRow> {
    const s = await this.prisma.practiceSession.findFirst({ where: { id, userId }, include: sessionInclude });
    if (!s) throw new NotFoundException('Không tìm thấy buổi luyện');
    if (this.effectiveStatus(s) === 'ABANDONED' && s.status === 'IN_PROGRESS') {
      await this.prisma.practiceSession.update({ where: { id }, data: { status: 'ABANDONED' } });
      s.status = 'ABANDONED';
    }
    return s;
  }

  private async loadInProgress(userId: string, id: string): Promise<SessionRow> {
    const s = await this.load(userId, id);
    if (s.status !== 'IN_PROGRESS') throw new ConflictException('Buổi luyện đã kết thúc');
    return s;
  }

  /** Buổi bỏ dở quá 24 giờ coi như "bỏ dở". */
  private effectiveStatus(s: { status: SessionRow['status']; startedAt: Date }): SessionRow['status'] {
    if (s.status === 'IN_PROGRESS' && Date.now() - s.startedAt.getTime() > ABANDON_AFTER_MS) return 'ABANDONED';
    return s.status;
  }

  private toDetail(s: SessionRow): SessionDetail {
    const lastAi = [...s.turns].reverse().find((t) => t.speaker === 'AI');
    return {
      id: s.id,
      track: s.track,
      level: s.level,
      language: s.language,
      mainQuestionCount: s.mainQuestionCount,
      hasJd: s.jdText !== null,
      status: s.status,
      currentQuestion: lastAi?.questionIndex ?? 0,
      startedAt: s.startedAt,
      endedAt: s.endedAt,
      turns: s.turns.map((t) => ({
        seq: t.seq,
        speaker: t.speaker,
        kind: t.kind,
        questionIndex: t.questionIndex,
        text: t.text,
        createdAt: t.createdAt,
      })),
    };
  }
}
