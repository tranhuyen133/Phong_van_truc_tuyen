import { BillingService } from '../billing/billing.service.js';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, type PracticeTurn, type TurnKind } from '@prisma/client';
import { AiService, AiTurnError, type StreamTurnResult } from '../ai/ai.service.js';
import { CodeRoundService } from '../code-round/code-round.service.js';
import type { CodeContext, Rating, TranscriptLine, TurnContext } from '../ai/ai.types.js';
import type { TestResult } from '../code-round/code-round.service.js';
import type { StreamAction } from '../ai/turn-protocol.js';
import { vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AnswerDto, CreateSessionDto } from './practice.dto.js';
import { TurnConflictError, type TurnDone } from './practice.errors.js';
import { SessionLocks } from './session-locks.js';
import { notificationWrite, SESSION_NOTIFICATIONS } from '../notifications/notifications.service.js';
import { EMPTY_EXTRACTED, parseExtracted, resumeSnapshot } from '../resume/resume-text.js';

/** Một lượt AI stream: các mẩu chữ, kết thúc bằng lượt đã lưu. Bên gọi phải đọc tới hết (writeTurnStream). */
export type TurnStream = AsyncGenerator<string, TurnDone, undefined>;

export interface StreamOptions {
  /** Client ngắt kết nối (spec Q6). */
  signal: AbortSignal;
  /** Lúc server nhận yêu cầu: mốc của latency_first_token_ms (spec Q7). */
  receivedAt: number;
}

const BUSY = 'Buổi luyện đang có một lượt AI chưa xong. Đợi một chút rồi tải lại trang.';
/** Review T5 lỗi 1: buổi đổi giữa lúc đọc và lúc lấy khóa (yêu cầu khác vừa lưu lượt hoặc kết thúc buổi). */
const CHANGED = 'Buổi luyện vừa thay đổi ở một yêu cầu khác. Tải lại trang để xem lượt mới nhất.';
/** Review T5 lỗi 5: answers khi /opening chưa xong (buổi mới tạo chưa có câu đầu). */
const FIRST_PENDING = 'Câu hỏi đầu đang được tạo, đợi một chút rồi tải lại trang.';

/** Lượt cuối phải là câu hỏi của AI (chưa kết) thì mới nhận câu trả lời; trả lượt đó. */
function awaitingAnswer(s: { turns: PracticeTurn[] }): PracticeTurn {
  const last = s.turns.at(-1);
  if (!last) throw new ConflictException(FIRST_PENDING);
  if (last.speaker !== 'AI' || last.kind === 'CLOSING') {
    throw new ConflictException('Buổi đang chờ chấm điểm. Bấm "Kết thúc" để nhận nhận xét.');
  }
  return last;
}

/** Buổi đọc lại sau khi lấy khóa vẫn như lúc kiểm tra: cùng trạng thái, cùng lượt cuối. */
function unchanged(seen: { status: string; turns: PracticeTurn[] }, now: { status: string; turns: PracticeTurn[] }): boolean {
  return seen.status === now.status && seen.turns.length === now.turns.length && seen.turns.at(-1)?.seq === now.turns.at(-1)?.seq;
}

function kindOf(action: StreamAction): TurnKind {
  return action === 'FOLLOW_UP' ? 'FOLLOW_UP' : action === 'CLOSE' ? 'CLOSING' : 'QUESTION';
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';
}

/** Luyện lại cùng thiết lập trong khoảng này thì coi là bấm đúp. */
const RETRY_DEDUP_MS = 10_000;

const MAX_FOLLOW_UPS = 2;
/** Spec vong-code: mỗi câu chính của vòng code tối đa 1 câu hỏi tiếp. */
const MAX_FOLLOW_UPS_CODE = 1;
const NOT_SUBMITTED = 'Hãy nộp bài trước khi trao đổi với người phỏng vấn.';

function maxFollowUps(mode: 'VERBAL' | 'CODE'): number {
  return mode === 'CODE' ? MAX_FOLLOW_UPS_CODE : MAX_FOLLOW_UPS;
}

/** Tiêu chí áp dụng cho loại buổi: ALL + đúng loại (spec vong-code). */
function criteriaScope(mode: 'VERBAL' | 'CODE'): { appliesTo: { in: ('ALL' | 'VERBAL' | 'CODE')[] } } {
  return { appliesTo: { in: ['ALL', mode] } };
}
const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000;

export interface TurnDto {
  seq: number;
  speaker: 'AI' | 'USER';
  kind: TurnKind;
  questionIndex: number;
  text: string;
  createdAt: Date;
}

/** Spec vong-code: buổi CODE luôn 3 câu chính (AI hỏi về code sau khi nộp). */
const CODE_MAIN_QUESTIONS = 3;

export interface SessionDetail {
  id: string;
  mode: 'VERBAL' | 'CODE';
  codeLanguage: string | null;
  track: { id: string; slug: string; nameVi: string; nameEn: string };
  level: string;
  language: 'vi' | 'en';
  mainQuestionCount: number;
  hasJd: boolean;
  /** FR-39: buổi có bản chép CV (nội dung không trả về client). */
  hasResume: boolean;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
  currentQuestion: number;
  startedAt: Date;
  endedAt: Date | null;
  turns: TurnDto[];
}

export interface SessionSummary {
  id: string;
  mode: 'VERBAL' | 'CODE';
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
  mode: 'VERBAL' | 'CODE';
  /** Vòng code: bài đã nộp (test ẩn chỉ có trạng thái). Buổi hỏi đáp: null. */
  submission: { language: string; code: string; passed: number; total: number; results: TestResult[] } | null;
  /** Vòng code: tên đề. Buổi hỏi đáp: null. */
  problemTitle: string | null;
  /**
   * Spec goc-luyen-tap: đáp án mẫu đúng ngôn ngữ đã dùng. Chỉ có khi buổi code đã COMPLETED và đáp án đã qua kiểm;
   * không trả ở bất kỳ API nào khác của người tìm việc.
   */
  referenceSolution: { language: string; code: string } | null;
  trackName: string;
  level: string;
  /** Từ lúc bắt đầu tới lúc kết thúc, tính bằng giây. */
  durationSec: number | null;
  /** `turnSeq`: lượt trả lời có chứa câu trích `evidence`; null khi không tìm thấy. */
  ratings: (Rating & { name: string; description: string; turnSeq: number | null })[];
  /** Hội thoại; `offsetSec` = số giây từ đầu buổi. */
  turns: { seq: number; speaker: 'AI' | 'USER'; kind: TurnKind; text: string; offsetSec: number }[];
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

const sessionInclude = {
  track: { select: { id: true, slug: true, nameVi: true, nameEn: true, interviewerBrief: true } },
  turns: { orderBy: { seq: 'asc' } },
} as const satisfies Prisma.PracticeSessionInclude;
type SessionRow = Prisma.PracticeSessionGetPayload<{ include: typeof sessionInclude }>;

function average(ratings: Rating[]): number {
  return Math.round((ratings.reduce((n, r) => n + r.score, 0) / ratings.length) * 10) / 10;
}

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Lượt người luyện có chứa câu trích (bỏ khác biệt khoảng trắng). */
function turnWithEvidence(turns: PracticeTurn[], evidence: string | undefined): number | null {
  const needle = squash(evidence ?? '');
  if (!needle) return null;
  return turns.find((t) => t.speaker === 'USER' && squash(t.text).includes(needle))?.seq ?? null;
}

function secondsBetween(from: Date, to: Date): number {
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / 1000));
}

function toTranscript(turns: Pick<PracticeTurn, 'speaker' | 'kind' | 'text'>[]): TranscriptLine[] {
  return turns.map((t) => ({ speaker: t.speaker, kind: t.kind, text: t.text }));
}

/** Gọi lại /opening khi đã có câu đầu: cùng đường xử lý với stream thật (một mẩu chứa cả câu, rồi done). */
async function* replayTurn(t: PracticeTurn, status: TurnDone['sessionStatus']): TurnStream {
  yield t.text;
  return { turnId: t.id, kind: t.kind, questionIndex: t.questionIndex, sessionStatus: status, text: t.text };
}

@Injectable()
export class PracticeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly locks: SessionLocks,
    private readonly codeRound: CodeRoundService,
    private readonly billing: BillingService,
  ) {}

  async quota(userId: string): Promise<Quota> {
    const row = await this.prisma.practiceDailyUsage.findUnique({
      where: { userId_day: { userId, day: new Date(`${vnDay()}T00:00:00.000Z`) } },
      select: { count: true },
    });
    const usedToday = row?.count ?? 0;
    // Spec goi-tra-phi: hạn mức theo gói đang hiệu lực.
    const limit = await this.billing.dailyLimitFor(userId);
    return { limit, usedToday, remaining: Math.max(0, limit - usedToday) };
  }

  /**
   * FR-05: trừ một lượt của ngày hôm nay (giờ Việt Nam) bằng một câu lệnh duy nhất. Postgres khóa đúng dòng
   * (user, ngày) nên các yêu cầu đồng thời xếp hàng; dòng đã đủ `limit` thì không tăng và không trả dòng nào.
   * Trả về ngày đã trừ (để trả lượt đúng ngày đó), hoặc null nếu hết lượt.
   */
  private async reserveDailySlot(userId: string, limit: number): Promise<string | null> {
    if (limit <= 0) return null;
    const day = vnDay();
    const rows = await this.prisma.$queryRaw<{ count: number }[]>`
      INSERT INTO practice_daily_usage (user_id, day, count)
      VALUES (${userId}::uuid, ${day}::date, 1)
      ON CONFLICT (user_id, day) DO UPDATE SET count = practice_daily_usage.count + 1
        WHERE practice_daily_usage.count < ${limit}
      RETURNING count`;
    return rows.length > 0 ? day : null;
  }

  /** Trả lại lượt cho đúng ngày đã trừ (không tính lại "hôm nay": có thể đã qua 0h). */
  private async releaseDailySlot(userId: string, day: string): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE practice_daily_usage SET count = count - 1
      WHERE user_id = ${userId}::uuid AND day = ${day}::date AND count > 0`;
  }

  /**
   * FR-07 spec Q2: tạo buổi, trừ lượt ngày, không gọi AI (`turns: []`); phòng luyện gọi `/opening` lấy câu đầu.
   */
  async create(userId: string, dto: CreateSessionDto): Promise<SessionDetail> {
    await this.assertMayPractice(userId);
    const track = await this.prisma.interviewTrack.findFirst({ where: { id: dto.trackId, active: true } });
    if (!track) throw new BadRequestException('Vị trí không tồn tại');
    if (!track.levels.includes(dto.level)) throw new BadRequestException('Cấp độ không hợp lệ cho vị trí này');
    // Spec vong-code: chọn đề trước khi trừ lượt (vị trí chưa có đề → 422, không mất lượt).
    const isCode = dto.mode === 'CODE';
    // FR-39: kiểm CV trước khi trừ lượt (lỗi không làm mất lượt).
    const resumeSnapshotText = dto.resumeId ? await this.resumeSnapshotFor(userId, dto.resumeId, isCode) : null;
    const questionId = isCode ? await this.codeRound.pickQuestion(track.slug, dto.level, dto.codeLanguage ?? '') : null;

    return this.openSession(userId, {
      trackId: track.id,
      level: dto.level,
      language: dto.language,
      mainQuestionCount: isCode ? CODE_MAIN_QUESTIONS : dto.mainQuestionCount,
      jdText: dto.jdText || null,
      // CV đã lưu mà trống hết thì coi như không dùng CV.
      resumeSnapshot: resumeSnapshotText || null,
      ...(isCode ? { mode: 'CODE' as const, questionId, codeLanguage: dto.codeLanguage } : {}),
    });
  }

  /**
   * Spec goc-luyen-tap: buổi mới cùng thiết lập với buổi đã kết thúc (vòng code: cùng đề). Đi chung mọi kiểm tra và hạn mức
   * với tạo buổi. Bấm đúp chỉ tạo một buổi: khóa theo buổi gốc chặn yêu cầu đến khi yêu cầu đầu còn chạy; yêu cầu đến ngay sau
   * đó thì thấy buổi giống hệt vừa tạo.
   */
  async retry(userId: string, id: string): Promise<SessionDetail> {
    const { release, s } = await this.lockAndReload(userId, id);
    try {
      if (s.status === 'IN_PROGRESS') throw new ConflictException('Buổi này chưa kết thúc, bạn luyện tiếp buổi đó nhé.');
      await this.assertMayPractice(userId);
      const track = await this.prisma.interviewTrack.findFirst({ where: { id: s.trackId, active: true }, select: { levels: true } });
      if (!track?.levels.includes(s.level)) throw new UnprocessableEntityException('Vị trí hoặc cấp độ của buổi này không còn dùng nữa.');
      if (s.mode === 'CODE') await this.codeRound.assertAvailable(s.questionId, s.codeLanguage);
      const settings = {
        trackId: s.trackId,
        level: s.level,
        language: s.language,
        mainQuestionCount: s.mainQuestionCount,
        jdText: s.jdText,
        resumeSnapshot: s.resumeSnapshot,
        mode: s.mode,
        questionId: s.questionId,
        codeLanguage: s.codeLanguage,
      };
      const justMade = await this.prisma.practiceSession.findFirst({
        where: { userId, ...settings, id: { not: id }, startedAt: { gte: new Date(Date.now() - RETRY_DEDUP_MS) } },
        select: { id: true },
      });
      if (justMade) throw new ConflictException('Buổi mới vừa được tạo rồi. Bạn mở buổi đó ở trang Luyện phỏng vấn nhé.');
      return await this.openSession(userId, settings);
    } finally {
      release();
    }
  }

  /** Email đã xác minh và đã đồng ý xử lý dữ liệu; thiếu → 403. */
  private async assertMayPractice(userId: string): Promise<void> {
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
  }

  /** Kiểm công tắc AI, trần tháng, trừ lượt ngày rồi tạo buổi. Bên gọi đã kiểm người dùng và thiết lập. */
  private async openSession(userId: string, data: Omit<Prisma.PracticeSessionUncheckedCreateInput, 'userId'>): Promise<SessionDetail> {
    // R3: AI tắt → 503 AI_DISABLED, không trừ lượt (cùng lý do với kiểm trần ngay dưới).
    this.ai.assertEnabled();
    // Kiểm trần tháng TRƯỚC khi trừ lượt: hệ thống tạm ngưng thì không ai bị trừ lượt oan.
    // Bước này không nguyên tử với các lời gọi AI đang chạy: vài yêu cầu sát trần vẫn có thể lọt qua.
    // Chấp nhận được vì trần tháng là giới hạn mềm (NFR-07: vượt tối đa ≈ số lời gọi đồng thời × chi phí một lời gọi).
    if (await this.ai.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng luyện tập vì đã dùng hết ngân sách AI tháng này.');
    }
    const limit = await this.billing.dailyLimitFor(userId);
    const day = await this.reserveDailySlot(userId, limit);
    if (!day) {
      throw new HttpException(`Bạn đã dùng hết ${limit} buổi hôm nay. Quay lại sau 0h nhé.`, HttpStatus.TOO_MANY_REQUESTS);
    }

    let session;
    try {
      session = await this.prisma.practiceSession.create({
        data: { ...data, userId },
      });
    } catch (e) {
      // Không tạo được buổi: trả lượt ngày vừa trừ.
      await this.releaseDailySlot(userId, day);
      throw e;
    }
    // Vòng code: AI hỏi sau khi nộp bài; buổi chữ: phòng luyện gọi /opening.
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
      mode: r.mode,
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

  /**
   * FR-07 spec Q2: stream câu hỏi đầu. Gọi lại an toàn: đã có câu đầu → trả lại đúng lượt đó (một mẩu + done), không gọi AI.
   * Lỗi trả mã HTTP (404, 409, 503) đều ném ở đây, trước khi mở stream.
   */
  async openingStream(userId: string, id: string, opts: StreamOptions): Promise<TurnStream> {
    const seen = await this.load(userId, id);
    const first = seen.turns[0];
    if (first) return replayTurn(first, seen.status);
    if (seen.status !== 'IN_PROGRESS') throw new ConflictException('Buổi luyện đã kết thúc');
    // Vòng code: AI chỉ hỏi sau khi nộp bài (bài nộp đã khóa, không đổi nữa nên đọc trước khi lấy khóa được).
    const code = seen.mode === 'CODE' ? await this.codeContext(seen.id) : undefined;
    const { release, s } = await this.lockAndReload(userId, id);
    try {
      if (!unchanged(seen, s)) throw new ConflictException(CHANGED);
      const turn = await this.ai.streamTurn(this.turnContext(s, 0, 0, code), ['ASK'], { userId, sessionId: s.id }, opts);
      return this.persistOpening(turn, s, userId, release);
    } catch (e) {
      release();
      throw e;
    }
  }

  /**
   * FR-07: câu trả lời + stream lượt AI tiếp theo. Câu trả lời và lượt AI chỉ được lưu cùng lúc, khi AI xong và hợp lệ.
   * Lỗi trả mã HTTP (404, 409, 503) đều ném ở đây, trước khi mở stream.
   */
  async answerStream(userId: string, id: string, dto: AnswerDto, opts: StreamOptions): Promise<TurnStream> {
    const seen = await this.loadInProgress(userId, id);
    const last = awaitingAnswer(seen);
    const { release, s } = await this.lockAndReload(userId, id);
    if (!unchanged(seen, s)) {
      release();
      throw new ConflictException(CHANGED);
    }
    const qi = last.questionIndex;
    const followUps = s.turns.filter((t) => t.kind === 'FOLLOW_UP' && t.questionIndex === qi).length;
    // Spec Q1: danh sách hành động hợp lệ của lượt (nghiệp vụ quyết, kiểm ở server).
    const allowed: StreamAction[] = [];
    if (followUps < maxFollowUps(s.mode)) allowed.push('FOLLOW_UP');
    allowed.push(qi < s.mainQuestionCount ? 'NEXT' : 'CLOSE');

    try {
      const code = s.mode === 'CODE' ? await this.codeContext(s.id) : undefined;
      const ctx = this.turnContext(s, qi, followUps, code);
      ctx.transcript.push({ speaker: 'USER', kind: 'ANSWER', text: dto.text });
      const turn = await this.ai.streamTurn(ctx, allowed, { userId, sessionId: s.id }, opts);
      return this.persistAnswer(turn, s.id, last.seq, qi, dto.text, release);
    } catch (e) {
      release();
      throw e;
    }
  }

  private async *persistOpening(
    turn: AsyncGenerator<string, StreamTurnResult, undefined>,
    s: SessionRow,
    userId: string,
    release: () => void,
  ): TurnStream {
    try {
      const result = yield* turn;
      try {
        const saved = await this.prisma.practiceTurn.create({
          data: { sessionId: s.id, seq: 1, speaker: 'AI', kind: kindOf(result.action), questionIndex: 1, text: result.text },
        });
        return { turnId: saved.id, kind: saved.kind, questionIndex: 1, sessionStatus: 'IN_PROGRESS', text: saved.text };
      } catch (e) {
        if (isUniqueViolation(e)) throw new TurnConflictError();
        throw e;
      }
    } catch (e) {
      // Câu hỏi mở 6: lượt đầu lỗi → trả lượt ngày, xóa buổi 0 lượt (ai_usage của lời gọi lỗi còn, bỏ liên kết).
      // Bị hủy (client ngắt) thì giữ buổi: tải lại trang sẽ gọi lại /opening.
      // Vòng code: buổi đã có bài nộp, không xóa; gọi lại /opening để hỏi lại.
      if (e instanceof AiTurnError && e.code !== 'CANCELLED' && s.mode === 'VERBAL') await this.discardEmptySession(userId, s);
      throw e;
    } finally {
      release();
    }
  }

  private async *persistAnswer(
    turn: AsyncGenerator<string, StreamTurnResult, undefined>,
    sessionId: string,
    lastSeq: number,
    qi: number,
    answer: string,
    release: () => void,
  ): TurnStream {
    try {
      const result = yield* turn;
      const kind = kindOf(result.action);
      const nextQi = result.action === 'NEXT' ? qi + 1 : qi;
      try {
        const [, ai] = await this.prisma.$transaction([
          this.prisma.practiceTurn.create({
            data: { sessionId, seq: lastSeq + 1, speaker: 'USER', kind: 'ANSWER', questionIndex: qi, text: answer },
          }),
          this.prisma.practiceTurn.create({
            data: { sessionId, seq: lastSeq + 2, speaker: 'AI', kind, questionIndex: nextQi, text: result.text },
          }),
        ]);
        // Spec Q5: CLOSING không chấm trong stream; client gọi /end.
        return { turnId: ai.id, kind, questionIndex: nextQi, sessionStatus: 'IN_PROGRESS', text: ai.text };
      } catch (e) {
        if (isUniqueViolation(e)) throw new TurnConflictError();
        throw e;
      }
    } finally {
      release();
    }
  }

  /**
   * Review T5 lỗi 1: lấy khóa buổi (409 nếu đang bận) rồi ĐỌC LẠI buổi. Lần đọc trước khi lấy khóa có thể đã cũ: yêu cầu
   * khác vừa lưu lượt, kết thúc hay chấm buổi rồi nhả khóa. Bên gọi so lại bằng `unchanged` hoặc trạng thái.
   */
  private async lockAndReload(userId: string, id: string): Promise<{ release: () => void; s: SessionRow }> {
    const release = this.locks.acquire(id);
    if (!release) throw new ConflictException(BUSY);
    try {
      return { release, s: await this.load(userId, id) };
    } catch (e) {
      release();
      throw e;
    }
  }

  /** Buổi 0 lượt có lượt đầu lỗi: trả lượt ngày đã trừ lúc tạo buổi, xóa buổi, giữ ai_usage (bỏ liên kết). */
  private async discardEmptySession(userId: string, s: SessionRow): Promise<void> {
    const deleted = await this.prisma.$transaction(async (tx) => {
      const turns = await tx.practiceTurn.count({ where: { sessionId: s.id } });
      if (turns > 0) return false;
      await tx.aiUsage.updateMany({ where: { sessionId: s.id }, data: { sessionId: null } });
      await tx.practiceSession.delete({ where: { id: s.id } });
      return true;
    });
    if (deleted) await this.releaseDailySlot(userId, vnDay(s.startedAt));
  }

  /** Vòng code: đề + bài nộp cho prompt. Chưa nộp → 409. Không đưa input hay đáp án test ẩn (chỉ trạng thái). */
  private async codeContext(sessionId: string): Promise<CodeContext> {
    const row = await this.prisma.practiceSession.findUnique({
      where: { id: sessionId },
      select: { question: { select: { title: true, bodyMd: true } }, codeRuns: { where: { kind: 'SUBMIT' }, take: 1 } },
    });
    const sub = row?.codeRuns[0];
    if (!sub || !row.question) throw new ConflictException(NOT_SUBMITTED);
    const results = sub.results as unknown as TestResult[];
    return {
      problemTitle: row.question.title,
      problemBody: row.question.bodyMd,
      language: sub.language,
      code: sub.code,
      passed: sub.passed,
      total: sub.total,
      failedStatuses: results.filter((r) => r.status !== 'PASSED').map((r) => r.status),
    };
  }

  private turnContext(s: SessionRow, questionIndex: number, followUps: number, code?: CodeContext): TurnContext {
    return {
      language: s.language,
      trackName: s.language === 'vi' ? s.track.nameVi : s.track.nameEn,
      level: s.level,
      jdText: s.jdText,
      resumeSnapshot: s.resumeSnapshot,
      trackBrief: s.track.interviewerBrief,
      mainQuestionCount: s.mainQuestionCount,
      questionIndex,
      followUpsOnCurrent: followUps,
      transcript: toTranscript(s.turns),
      ...(code ? { code } : {}),
    };
  }

  /**
   * Kết thúc và chấm. FR-07 spec Q5: gọi lại an toàn — buổi đã kết thúc trả kết quả có sẵn (200, không gọi AI);
   * đang chấm hoặc đang có lượt AI dở (khóa buổi) → 409.
   */
  async end(userId: string, id: string): Promise<SessionDetail> {
    const seen = await this.load(userId, id);
    if (seen.status !== 'IN_PROGRESS') return this.toDetail(seen);
    // Khóa đang bị giữ có thể do lượt stream chứ không chỉ do chấm (review T5 lỗi 5): dùng thông báo chung.
    const { release, s } = await this.lockAndReload(userId, id);
    try {
      // Review T5 lỗi 1: yêu cầu khác có thể vừa chấm xong (không chấm lần hai) hoặc vừa lưu câu trả lời đầu (không bỏ dở).
      if (s.status !== 'IN_PROGRESS') return this.toDetail(s);
      // Vòng code: có bài nộp thì chấm (code là bằng chứng chính, kể cả chưa trả lời AI); chưa nộp thì bỏ dở.
      const gradable =
        s.mode === 'CODE'
          ? (await this.prisma.codeRun.count({ where: { sessionId: id, kind: 'SUBMIT' } })) > 0
          : s.turns.some((t) => t.speaker === 'USER');
      if (!gradable) {
        // Chưa trả lời câu nào: không chấm, không tốn tiền.
        await this.prisma.$transaction([
          this.prisma.practiceSession.update({ where: { id }, data: { status: 'ABANDONED', endedAt: new Date() } }),
          notificationWrite(this.prisma, userId, 'SESSION_ABANDONED', id),
        ]);
      } else {
        await this.finish(userId, id);
      }
    } finally {
      release();
    }
    return this.detail(userId, id);
  }

  async feedback(userId: string, id: string): Promise<FeedbackDto> {
    const s = await this.prisma.practiceSession.findFirst({
      where: { id, userId },
      include: {
        feedback: true,
        track: { include: { criteria: { orderBy: { sortOrder: 'asc' } } } },
        codeRuns: { where: { kind: 'SUBMIT' }, take: 1 },
        turns: { orderBy: { seq: 'asc' } },
        question: { select: { title: true, verifiedAt: true, references: { select: { language: true, code: true } } } },
      },
    });
    if (!s) throw new NotFoundException('Không tìm thấy buổi luyện');
    if (!s.feedback) throw new ConflictException('Buổi luyện chưa được chấm');
    const vi = s.language === 'vi';
    // FR-21: ưu tiên tên đã lưu lúc chấm; buổi chấm trước FR-21 chưa có thì tra cấu hình hiện tại.
    const ratings = (s.feedback.ratings as unknown as (Rating & { name?: string; description?: string })[]).map((r) => {
      const c = s.track.criteria.find((x) => x.key === r.criterionKey);
      return {
        ...r,
        name: r.name ?? (c ? (vi ? c.nameVi : c.nameEn) : r.criterionKey),
        description: r.description ?? c?.description ?? '',
        turnSeq: turnWithEvidence(s.turns, r.evidence),
      };
    });
    const sub = s.codeRuns[0];
    const reference =
      s.mode === 'CODE' && s.status === 'COMPLETED' && s.question?.verifiedAt
        ? s.question.references.find((r) => r.language === s.codeLanguage && r.code.trim())
        : undefined;
    return {
      sessionId: s.id,
      mode: s.mode,
      submission: sub
        ? { language: sub.language, code: sub.code, passed: sub.passed, total: sub.total, results: sub.results as unknown as TestResult[] }
        : null,
      problemTitle: s.question?.title ?? null,
      referenceSolution: reference ? { language: reference.language, code: reference.code } : null,
      trackName: vi ? s.track.nameVi : s.track.nameEn,
      level: s.level,
      durationSec: s.endedAt ? secondsBetween(s.startedAt, s.endedAt) : null,
      ratings,
      turns: s.turns.map((t) => ({
        seq: t.seq,
        speaker: t.speaker,
        kind: t.kind,
        text: t.text,
        offsetSec: secondsBetween(s.startedAt, t.createdAt),
      })),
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
      // FR-43: thông báo về buổi đã xóa không còn chỗ để mở.
      this.prisma.notification.deleteMany({ where: { userId, type: { in: SESSION_NOTIFICATIONS }, targetId: id } }),
    ]);
  }

  async removeAll(userId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.aiUsage.updateMany({ where: { userId }, data: { sessionId: null } }),
      this.prisma.practiceSession.deleteMany({ where: { userId } }),
      // FR-38: "xóa toàn bộ dữ liệu" gồm cả CV đã tải.
      this.prisma.resume.deleteMany({ where: { userId } }),
      this.prisma.savedJob.deleteMany({ where: { userId } }),
      this.prisma.notification.deleteMany({ where: { userId, type: { in: SESSION_NOTIFICATIONS } } }),
    ]);
  }

  // ===== nội bộ =====

  /** FR-39: bản chép từ CV đã lưu của chính người dùng. Người khác → 404, chưa lưu → 409, vòng code → 400. */
  private async resumeSnapshotFor(userId: string, resumeId: string, isCode: boolean): Promise<string> {
    if (isCode) throw new BadRequestException('CV chỉ dùng cho buổi hỏi đáp.');
    const cv = await this.prisma.resume.findFirst({ where: { id: resumeId, userId }, select: { extracted: true, confirmedAt: true } });
    if (!cv) throw new NotFoundException('Không tìm thấy CV.');
    if (!cv.confirmedAt) throw new ConflictException('Bạn cần kiểm tra và lưu CV trước khi dùng để luyện.');
    return resumeSnapshot(parseExtracted(cv.extracted) ?? EMPTY_EXTRACTED);
  }

  private async finish(userId: string, id: string): Promise<void> {
    const mode = (await this.prisma.practiceSession.findFirstOrThrow({ where: { id, userId }, select: { mode: true } })).mode;
    const s = await this.prisma.practiceSession.findFirstOrThrow({
      where: { id, userId },
      include: {
        turns: { orderBy: { seq: 'asc' } },
        // FR-21: tiêu chí đã tắt không chấm buổi mới.
        track: { include: { criteria: { where: { ...criteriaScope(mode), active: true }, orderBy: { sortOrder: 'asc' } } } },
      },
    });
    const code = mode === 'CODE' ? await this.codeContext(id) : undefined;
    const vi = s.language === 'vi';
    const criteria = s.track.criteria.map((c) => ({ key: c.key, name: vi ? c.nameVi : c.nameEn, description: c.description }));
    const result = await this.ai.scoreSession(
      {
        language: s.language,
        trackName: vi ? s.track.nameVi : s.track.nameEn,
        level: s.level,
        jdText: s.jdText,
        criteria,
        transcript: toTranscript(s.turns),
        ...(code ? { code } : {}),
      },
      { userId, sessionId: id },
    );
    await this.prisma.$transaction([
      this.prisma.practiceFeedback.create({
        data: {
          sessionId: id,
          // FR-21: lưu tên và mô tả tiêu chí lúc chấm, để quản trị đổi tên sau không làm đổi nhận xét cũ.
          ratings: result.ratings.map((r) => {
            const c = criteria.find((x) => x.key === r.criterionKey);
            return c ? { ...r, name: c.name, description: c.description } : r;
          }) as unknown as Prisma.InputJsonValue,
          strengths: result.strengths,
          improvements: result.improvements,
        },
      }),
      this.prisma.practiceSession.update({ where: { id }, data: { status: 'COMPLETED', endedAt: new Date() } }),
      // FR-43: báo nhận xét đã xong (người dùng có thể đã rời phòng luyện).
      notificationWrite(this.prisma, userId, 'FEEDBACK_READY', id),
    ]);
  }

  private async load(userId: string, id: string): Promise<SessionRow> {
    const s = await this.prisma.practiceSession.findFirst({ where: { id, userId }, include: sessionInclude });
    if (!s) throw new NotFoundException('Không tìm thấy buổi luyện');
    if (this.effectiveStatus(s) === 'ABANDONED' && s.status === 'IN_PROGRESS') {
      await this.prisma.$transaction([
        this.prisma.practiceSession.update({ where: { id }, data: { status: 'ABANDONED' } }),
        notificationWrite(this.prisma, userId, 'SESSION_ABANDONED', id),
      ]);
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
      mode: s.mode,
      codeLanguage: s.codeLanguage,
      track: s.track,
      level: s.level,
      language: s.language,
      mainQuestionCount: s.mainQuestionCount,
      hasJd: s.jdText !== null,
      hasResume: s.resumeSnapshot !== null,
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
