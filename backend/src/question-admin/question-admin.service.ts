import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Difficulty, Prisma, QuestionType } from '@prisma/client';
import { recordAdminAction } from '../audit/audit-log.js';
import { CODE_RUNNER, type CodeRunner } from '../code-round/code-runner.js';
import { testStatus, type TestStatus } from '../code-round/output-compare.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { QuestionContentDto, QuestionListQueryDto } from './question-admin.dto.js';

/** Buổi IN_PROGRESS quá 24 giờ coi là bỏ dở (như FR-07), không giữ khóa nội dung đề. */
const IN_USE_WINDOW_MS = 24 * 60 * 60 * 1000;
const SHOWN_OUTPUT_CHARS = 2048;

export interface AdminQuestionSummary {
  id: string;
  title: string;
  type: QuestionType;
  difficulty: Difficulty;
  tags: string[];
  trackSlugs: string[];
  levels: string[];
  languages: string[];
  publicTests: number;
  hiddenTests: number;
  sessionCount: number;
  active: boolean;
  verifiedAt: Date | null;
  updatedAt: Date;
  inUse: boolean;
}

export interface AdminQuestionDetail {
  id: string;
  title: string;
  bodyMd: string;
  type: QuestionType;
  difficulty: Difficulty;
  tags: string[];
  solutionMd: string | null;
  trackSlugs: string[];
  levels: string[];
  languages: { language: string; starterCode: string; referenceCode: string }[];
  tests: { input: string; expectedOutput: string; isHidden: boolean }[];
  active: boolean;
  verifiedAt: Date | null;
  updatedAt: Date;
  inUse: boolean;
}

export interface VerifyTestResult {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  status: TestStatus;
  stdout: string;
  stderr: string;
  timeMs: number;
}

export interface VerifyOutcome {
  ok: boolean;
  verifiedAt: Date | null;
  languages: { language: string; passed: number; total: number; results: VerifyTestResult[] }[];
}

type Tx = Prisma.TransactionClient;

const clip = (s: string) => (s.length > SHOWN_OUTPUT_CHARS ? s.slice(0, SHOWN_OUTPUT_CHARS) : s);

/**
 * FR-45 (specs/de-vong-code): ADMIN soạn đề vòng code. Không xóa hẳn (chỉ tắt). Bật cần đáp án mẫu đã qua mọi test với
 * nội dung hiện tại. Đề có buổi đang làm thì khóa nội dung. Mỗi thao tác ghi nhật ký FR-46 trong cùng transaction.
 */
@Injectable()
export class QuestionAdminService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CODE_RUNNER) private readonly runner: CodeRunner,
  ) {}

  private inUseWhere(now = new Date()): Prisma.PracticeSessionWhereInput {
    return { status: 'IN_PROGRESS', startedAt: { gte: new Date(now.getTime() - IN_USE_WINDOW_MS) } };
  }

  async list(q: QuestionListQueryDto): Promise<AdminQuestionSummary[]> {
    const rows = await this.prisma.question.findMany({
      where: { ...(q.type ? { type: q.type } : {}), ...(q.difficulty ? { difficulty: q.difficulty } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      include: {
        templates: { select: { language: true } },
        testCases: { select: { isHidden: true } },
        _count: { select: { sessions: true } },
        sessions: { where: this.inUseWhere(), select: { id: true }, take: 1 },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      type: r.type,
      difficulty: r.difficulty,
      tags: r.tags,
      trackSlugs: r.trackSlugs,
      levels: r.levels,
      languages: r.templates.map((t) => t.language).sort(),
      publicTests: r.testCases.filter((t) => !t.isHidden).length,
      hiddenTests: r.testCases.filter((t) => t.isHidden).length,
      sessionCount: r._count.sessions,
      active: r.active,
      verifiedAt: r.verifiedAt,
      updatedAt: r.updatedAt,
      inUse: r.sessions.length > 0,
    }));
  }

  detail(id: string): Promise<AdminQuestionDetail> {
    return this.read(this.prisma, id);
  }

  async create(adminId: string, dto: QuestionContentDto): Promise<AdminQuestionDetail> {
    await this.check(dto);
    return this.prisma.$transaction(async (tx) => {
      // Đề mới luôn tắt và chưa kiểm.
      const q = await tx.question.create({ data: { ...this.fields(dto), active: false, verifiedAt: null } });
      await this.writeChildren(tx, q.id, dto);
      await recordAdminAction(tx, { actorId: adminId, action: 'QUESTION_CREATE', targetType: 'QUESTION', targetId: q.id });
      return this.read(tx, q.id);
    });
  }

  /**
   * Tỷ lệ làm đúng (%) theo đề: buổi có lần nộp CUỐI qua mọi test / buổi đã nộp. Đề chưa ai nộp thì không có trong Map.
   */
  async correctRates(): Promise<Map<string, number>> {
    const rows = await this.prisma.$queryRaw<{ question_id: string; rate: number }[]>`
      SELECT question_id, round(100.0 * count(*) FILTER (WHERE passed = total) / count(*))::int AS rate
      FROM (
        SELECT DISTINCT ON (r.session_id) s.question_id, r.passed, r.total
        FROM code_runs r JOIN practice_sessions s ON s.id = r.session_id
        WHERE r.kind = 'SUBMIT' AND s.question_id IS NOT NULL
        ORDER BY r.session_id, r.created_at DESC
      ) cuoi
      GROUP BY question_id`;
    return new Map(rows.map((r) => [r.question_id, r.rate]));
  }

  /** `allowActive: false` (phỏng vấn viên): đề đang bật thì không cho sửa, kiểm sau khi đã khóa dòng. */
  async replace(adminId: string, id: string, dto: QuestionContentDto, { allowActive = true } = {}): Promise<AdminQuestionDetail> {
    await this.check(dto);
    return this.prisma.$transaction(async (tx) => {
      const locked = await this.lock(tx, id);
      if (locked.active && !allowActive) {
        throw new ForbiddenException('Đề đang bật cho người tìm việc luyện, chỉ quản trị viên sửa được.');
      }
      if (await tx.practiceSession.findFirst({ where: { questionId: id, ...this.inUseWhere() }, select: { id: true } })) {
        throw new ConflictException('Đề đang có buổi làm dở nên chưa sửa nội dung được. Bạn vẫn tắt đề được.');
      }
      await tx.questionTemplate.deleteMany({ where: { questionId: id } });
      await tx.questionReference.deleteMany({ where: { questionId: id } });
      await tx.testCase.deleteMany({ where: { questionId: id } });
      // Nội dung đổi → mất trạng thái đã kiểm (phải chạy thử lại trước khi bật lại).
      await tx.question.update({ where: { id }, data: { ...this.fields(dto), verifiedAt: null, updatedAt: new Date() } });
      await this.writeChildren(tx, id, dto);
      await recordAdminAction(tx, { actorId: adminId, action: 'QUESTION_UPDATE', targetType: 'QUESTION', targetId: id });
      return this.read(tx, id);
    });
  }

  async setActive(adminId: string, id: string, active: boolean): Promise<AdminQuestionDetail> {
    return this.prisma.$transaction(async (tx) => {
      const q = await this.lock(tx, id);
      if (active && !q.verified_at) {
        throw new BadRequestException('Đề chưa được kiểm: bấm "Chạy thử đáp án" và cho đáp án mẫu qua hết test trước khi bật.');
      }
      await tx.question.update({ where: { id }, data: { active } });
      await recordAdminAction(tx, { actorId: adminId, action: 'QUESTION_UPDATE', targetType: 'QUESTION', targetId: id });
      return this.read(tx, id);
    });
  }

  /** Chạy đáp án mẫu từng ngôn ngữ qua mọi test (runner, không gọi AI). Chỉ đánh dấu đã kiểm khi nội dung không đổi giữa chừng. */
  async verify(adminId: string, id: string): Promise<VerifyOutcome> {
    const q = await this.prisma.question.findUnique({
      where: { id },
      include: { references: { orderBy: { language: 'asc' } }, testCases: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!q) throw new NotFoundException('Không tìm thấy đề.');
    const languages: VerifyOutcome['languages'] = [];
    for (const ref of q.references) {
      const raw = await this.runner.run(ref.language, ref.code, q.testCases.map((t) => t.input));
      const results = q.testCases.map((t, i) => ({
        input: t.input,
        expectedOutput: t.expectedOutput,
        isHidden: t.isHidden,
        status: testStatus(raw[i], t.expectedOutput),
        stdout: clip(raw[i].stdout),
        stderr: clip(raw[i].stderr),
        timeMs: raw[i].timeMs,
      }));
      languages.push({ language: ref.language, passed: results.filter((r) => r.status === 'PASSED').length, total: results.length, results });
    }
    const ok = languages.length > 0 && languages.every((l) => l.passed === l.total);
    if (!ok) return { ok, verifiedAt: null, languages };
    const verifiedAt = await this.prisma.$transaction(async (tx) => {
      const at = new Date();
      // So updatedAt: nội dung bị sửa trong lúc chạy thì kết quả này không còn đúng với đề.
      const n = await tx.question.updateMany({ where: { id, updatedAt: q.updatedAt }, data: { verifiedAt: at } });
      if (n.count === 0) return null;
      await recordAdminAction(tx, { actorId: adminId, action: 'QUESTION_UPDATE', targetType: 'QUESTION', targetId: id });
      return at;
    });
    if (!verifiedAt) throw new ConflictException('Đề vừa được sửa trong lúc chạy thử. Bấm "Chạy thử đáp án" lại.');
    return { ok, verifiedAt, languages };
  }

  /** Kiểm những luật DTO không tự kiểm được. */
  private async check(dto: QuestionContentDto): Promise<void> {
    const langs = dto.languages.map((l) => l.language);
    if (new Set(langs).size !== langs.length) throw new BadRequestException('Mỗi ngôn ngữ chỉ một lần.');
    if (!dto.tests.some((t) => !t.isHidden)) throw new BadRequestException('Cần ít nhất một test công khai.');
    const slugs = [...new Set(dto.trackSlugs)];
    const found = await this.prisma.interviewTrack.findMany({ where: { slug: { in: slugs } }, select: { slug: true } });
    const missing = slugs.filter((s) => !found.some((f) => f.slug === s));
    if (missing.length > 0) throw new BadRequestException(`Không có vị trí: ${missing.join(', ')}.`);
  }

  private fields(dto: QuestionContentDto) {
    return {
      title: dto.title,
      bodyMd: dto.bodyMd,
      type: dto.type,
      difficulty: dto.difficulty,
      tags: dto.tags.map((t) => t.trim()).filter(Boolean),
      solutionMd: dto.solutionMd?.trim() ? dto.solutionMd : null,
      trackSlugs: [...new Set(dto.trackSlugs)],
      levels: [...new Set(dto.levels)],
    };
  }

  private async writeChildren(tx: Tx, questionId: string, dto: QuestionContentDto): Promise<void> {
    await tx.questionTemplate.createMany({
      data: dto.languages.map((l) => ({ questionId, language: l.language, starterCode: l.starterCode })),
    });
    await tx.questionReference.createMany({
      data: dto.languages.map((l) => ({ questionId, language: l.language, code: l.referenceCode })),
    });
    await tx.testCase.createMany({
      data: dto.tests.map((t, i) => ({ questionId, input: t.input, expectedOutput: t.expectedOutput, isHidden: t.isHidden, sortOrder: i })),
    });
  }

  /** Khóa dòng đề: sửa nội dung, bật/tắt không chen nhau. */
  private async lock(tx: Tx, id: string): Promise<{ verified_at: Date | null; active: boolean }> {
    const rows = await tx.$queryRaw<{ verified_at: Date | null; active: boolean }[]>`
      SELECT verified_at, active FROM questions WHERE id = ${id}::uuid FOR UPDATE`;
    if (rows.length === 0) throw new NotFoundException('Không tìm thấy đề.');
    return rows[0];
  }

  private async read(db: Tx | PrismaService, id: string): Promise<AdminQuestionDetail> {
    const q = await db.question.findUnique({
      where: { id },
      include: {
        templates: true,
        references: true,
        testCases: { orderBy: { sortOrder: 'asc' } },
        sessions: { where: this.inUseWhere(), select: { id: true }, take: 1 },
      },
    });
    if (!q) throw new NotFoundException('Không tìm thấy đề.');
    const langs = [...new Set([...q.templates.map((t) => t.language), ...q.references.map((r) => r.language)])].sort();
    return {
      id: q.id,
      title: q.title,
      bodyMd: q.bodyMd,
      type: q.type,
      difficulty: q.difficulty,
      tags: q.tags,
      solutionMd: q.solutionMd,
      trackSlugs: q.trackSlugs,
      levels: q.levels,
      languages: langs.map((language) => ({
        language,
        starterCode: q.templates.find((t) => t.language === language)?.starterCode ?? '',
        referenceCode: q.references.find((r) => r.language === language)?.code ?? '',
      })),
      tests: q.testCases.map((t) => ({ input: t.input, expectedOutput: t.expectedOutput, isHidden: t.isHidden })),
      active: q.active,
      verifiedAt: q.verifiedAt,
      updatedAt: q.updatedAt,
      inUse: q.sessions.length > 0,
    };
  }
}
