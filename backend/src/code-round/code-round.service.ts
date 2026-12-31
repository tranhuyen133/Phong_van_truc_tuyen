import {
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { SessionLocks } from '../practice/session-locks.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CODE_RUNNER, type CodeRunner } from './code-runner.js';
import { testStatus, type TestStatus } from './output-compare.js';

/** Spec vong-code: 30 lần chạy thử mỗi buổi, đồng hồ 45 phút, output hiện tối đa 2 KB mỗi test. */
export const RUNS_LIMIT = 30;
export const CODE_ROUND_MINUTES = 45;
const SHOWN_OUTPUT_CHARS = 2048;

export interface PublicTestResult {
  hidden: false;
  input: string;
  expectedOutput: string;
  stdout: string;
  stderr: string;
  status: TestStatus;
  timeMs: number;
  truncated: boolean;
}

/** Test ẩn: chỉ trạng thái, không bao giờ có input, đáp án hay output. */
export interface HiddenTestResult {
  hidden: true;
  status: TestStatus;
  timeMs: number;
}

export type TestResult = PublicTestResult | HiddenTestResult;

export interface RunOutcome {
  kind: 'RUN' | 'SUBMIT';
  passed: number;
  total: number;
  results: TestResult[];
  createdAt: Date;
}

export interface CodeProblem {
  title: string;
  bodyMd: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  language: string;
  starterCode: string;
  publicTests: { input: string; expectedOutput: string }[];
  hiddenTestCount: number;
  runsUsed: number;
  runsLimit: number;
  deadlineAt: Date;
  submission: (RunOutcome & { code: string }) | null;
  lastRunCode: string | null;
  /** Kết quả lần chạy thử gần nhất (chỉ test công khai), để tải lại trang vẫn thấy. */
  lastRun: RunOutcome | null;
}

const BUSY = 'Code đang được chạy, đợi lượt trước xong rồi thử lại.';

const sessionWithProblem = {
  question: { include: { templates: true, testCases: { orderBy: [{ isHidden: 'asc' }, { sortOrder: 'asc' }] } } },
  codeRuns: { orderBy: { createdAt: 'asc' } },
} as const satisfies Prisma.PracticeSessionInclude;
type CodeSessionRow = Prisma.PracticeSessionGetPayload<{ include: typeof sessionWithProblem }>;

function clip(s: string): string {
  return s.length > SHOWN_OUTPUT_CHARS ? s.slice(0, SHOWN_OUTPUT_CHARS) : s;
}

function outcomeOf(run: { kind: 'RUN' | 'SUBMIT'; passed: number; total: number; results: Prisma.JsonValue; createdAt: Date }): RunOutcome {
  return { kind: run.kind, passed: run.passed, total: run.total, results: run.results as unknown as TestResult[], createdAt: run.createdAt };
}

/** Vòng code (spec vong-code T2): chọn đề, xem đề, chạy thử test công khai, nộp bài chạy cả test ẩn. */
@Injectable()
export class CodeRoundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly locks: SessionLocks,
    @Inject(CODE_RUNNER) private readonly runner: CodeRunner,
  ) {}

  /** Đề ngẫu nhiên đang bật cho (vị trí, cấp độ, ngôn ngữ). Không có → 422 (gọi trước khi trừ lượt ngày). */
  async pickQuestion(trackSlug: string, level: string, language: string): Promise<string> {
    const ids = await this.prisma.question.findMany({
      where: { active: true, trackSlugs: { has: trackSlug }, levels: { has: level }, templates: { some: { language } } },
      select: { id: true },
    });
    if (ids.length === 0) throw new UnprocessableEntityException('Chưa có đề cho vị trí và cấp độ này');
    return ids[Math.floor(Math.random() * ids.length)].id;
  }

  /** Luyện lại đúng đề cũ: đề đã tắt hoặc không còn ngôn ngữ đó → 422. */
  async assertAvailable(questionId: string | null, language: string | null): Promise<void> {
    const found =
      questionId && language
        ? await this.prisma.question.count({ where: { id: questionId, active: true, templates: { some: { language } } } })
        : 0;
    if (found === 0) throw new UnprocessableEntityException('Đề của buổi này không còn dùng nữa.');
  }

  async problem(userId: string, sessionId: string): Promise<CodeProblem> {
    const s = await this.load(userId, sessionId);
    const q = s.question;
    const language = s.codeLanguage ?? '';
    const submit = s.codeRuns.find((r) => r.kind === 'SUBMIT');
    const lastRun = s.codeRuns.filter((r) => r.kind === 'RUN').at(-1);
    return {
      title: q.title,
      bodyMd: q.bodyMd,
      difficulty: q.difficulty,
      language,
      starterCode: q.templates.find((t) => t.language === language)?.starterCode ?? '',
      publicTests: q.testCases.filter((t) => !t.isHidden).map((t) => ({ input: t.input, expectedOutput: t.expectedOutput })),
      hiddenTestCount: q.testCases.filter((t) => t.isHidden).length,
      runsUsed: s.codeRuns.filter((r) => r.kind === 'RUN').length,
      runsLimit: RUNS_LIMIT,
      deadlineAt: new Date(s.startedAt.getTime() + CODE_ROUND_MINUTES * 60_000),
      submission: submit ? { ...outcomeOf(submit), code: submit.code } : null,
      lastRunCode: lastRun?.code ?? null,
      lastRun: lastRun ? outcomeOf(lastRun) : null,
    };
  }

  run(userId: string, sessionId: string, code: string): Promise<RunOutcome> {
    return this.execute(userId, sessionId, code, 'RUN');
  }

  submit(userId: string, sessionId: string, code: string): Promise<RunOutcome> {
    return this.execute(userId, sessionId, code, 'SUBMIT');
  }

  /**
   * Chạy dưới khóa buổi (cùng khóa với lượt AI): hai yêu cầu cùng lúc → yêu cầu sau 409, nên không có hai bài nộp
   * hay lần chạy thứ 31. Đọc lại buổi sau khi lấy khóa rồi mới kiểm điều kiện.
   */
  private async execute(userId: string, sessionId: string, code: string, kind: 'RUN' | 'SUBMIT'): Promise<RunOutcome> {
    await this.load(userId, sessionId);
    const release = this.locks.acquire(sessionId);
    if (!release) throw new ConflictException(BUSY);
    try {
      const s = await this.load(userId, sessionId);
      if (s.status !== 'IN_PROGRESS') throw new ConflictException('Buổi luyện đã kết thúc');
      if (s.codeRuns.some((r) => r.kind === 'SUBMIT')) throw new ConflictException('Bạn đã nộp bài, không chạy hay nộp lại được.');
      if (kind === 'RUN' && s.codeRuns.filter((r) => r.kind === 'RUN').length >= RUNS_LIMIT) {
        throw new HttpException(`Bạn đã chạy thử ${RUNS_LIMIT} lần trong buổi này. Hãy nộp bài.`, HttpStatus.TOO_MANY_REQUESTS);
      }
      const tests = kind === 'RUN' ? s.question.testCases.filter((t) => !t.isHidden) : s.question.testCases;
      const raw = await this.runner.run(s.codeLanguage ?? '', code, tests.map((t) => t.input));
      const results: TestResult[] = tests.map((t, i) => {
        const r = raw[i];
        const status = testStatus(r, t.expectedOutput);
        if (t.isHidden) return { hidden: true, status, timeMs: r.timeMs };
        return {
          hidden: false,
          input: t.input,
          expectedOutput: t.expectedOutput,
          stdout: clip(r.stdout),
          stderr: clip(r.stderr),
          status,
          timeMs: r.timeMs,
          truncated: r.truncated || r.stdout.length > SHOWN_OUTPUT_CHARS,
        };
      });
      const saved = await this.prisma.codeRun.create({
        data: {
          sessionId,
          kind,
          language: s.codeLanguage ?? '',
          code,
          passed: results.filter((r) => r.status === 'PASSED').length,
          total: results.length,
          results: results as unknown as Prisma.InputJsonValue,
        },
      });
      return outcomeOf(saved);
    } finally {
      release();
    }
  }

  private async load(userId: string, sessionId: string): Promise<CodeSessionRow & { question: NonNullable<CodeSessionRow['question']> }> {
    const s = await this.prisma.practiceSession.findFirst({ where: { id: sessionId, userId }, include: sessionWithProblem });
    if (!s) throw new NotFoundException('Không tìm thấy buổi luyện');
    if (s.mode !== 'CODE' || !s.question) throw new ConflictException('Buổi này không phải vòng code');
    return { ...s, question: s.question };
  }
}
