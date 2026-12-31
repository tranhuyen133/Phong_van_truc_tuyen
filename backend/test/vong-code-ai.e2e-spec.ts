import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiService, AiTurnError, type StreamTurnResult } from '../src/ai/ai.service.js';
import type { ScoreContext, TurnContext } from '../src/ai/ai.types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CODE_RUNNER, type CodeRunner } from '../src/code-round/code-runner.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { RunResult } from '../src/runner/run-result.js';

/**
 * Vòng code T3 (spec vong-code): sau khi nộp, AI hỏi về chính code (dùng lại /opening, /answers, /end), tối đa 1 câu hỏi tiếp,
 * chấm theo tiêu chí CODE, trang nhận xét có khối bài nộp. Buổi hỏi đáp vẫn chấm theo tiêu chí cũ.
 * AI là bản giả của dự án (FakeAiProvider); theo dõi ngữ cảnh gửi cho AI bằng spy trên AiService.
 */
class EchoRunner implements CodeRunner {
  run(_language: string, code: string, inputs: string[]): Promise<RunResult[]> {
    return Promise.resolve(
      inputs.map((input) => ({ status: 'OK' as const, stdout: code.includes('ECHO') ? `${input}\n` : 'sai\n', stderr: '', timeMs: 4, truncated: false })),
    );
  }
}

/** Đọc toàn bộ thân trả về thành chuỗi (SSE). */
function readText(res: unknown, cb: (err: Error | null, body: unknown) => void): void {
  const stream = res as { setEncoding(e: BufferEncoding): void; on(ev: string, fn: (chunk?: string) => void): void };
  let d = '';
  stream.setEncoding('utf8');
  stream.on('data', (c) => (d += c ?? ''));
  stream.on('end', () => cb(null, d));
}

function events(raw: string): { event: string; data: Record<string, unknown> }[] {
  return raw
    .split('\n\n')
    .map((b) => b.trim())
    .filter(Boolean)
    .map((block) => {
      let event = 'message';
      let data = '';
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data += line.slice(5).trim();
      }
      return { event, data: JSON.parse(data) as Record<string, unknown> };
    });
}

describe('Vòng code: AI sau khi nộp và chấm (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let ai: AiService;
  const stamp = Date.now();
  const slug = `e2e-codeai-${stamp}`;
  let trackId = '';
  let questionId = '';
  const turnCtx: { ctx: TurnContext; allowed: readonly string[] }[] = [];
  const scoreCtx: ScoreContext[] = [];

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CODE_RUNNER)
      .useValue(new EchoRunner())
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    ai = mod.get(AiService);
    const streamTurn = ai.streamTurn.bind(ai);
    vi.spyOn(ai, 'streamTurn').mockImplementation((ctx, allowed, owner, opts) => {
      turnCtx.push({ ctx: structuredClone(ctx), allowed: [...allowed] });
      return streamTurn(ctx, allowed, owner, opts);
    });
    const scoreSession = ai.scoreSession.bind(ai);
    vi.spyOn(ai, 'scoreSession').mockImplementation((ctx, owner) => {
      scoreCtx.push(structuredClone(ctx));
      return scoreSession(ctx, owner);
    });

    trackId = (
      await prisma.interviewTrack.create({
        data: {
          industry: 'e2e',
          slug,
          nameVi: 'Code AI e2e',
          nameEn: 'Code AI e2e',
          levels: ['intern'],
          criteria: {
            create: [
              { key: 'giao_tiep', nameVi: 'Giao tiếp', nameEn: 'Communication', description: 'nói rõ', sortOrder: 0, appliesTo: 'VERBAL' },
              { key: 'chung', nameVi: 'Chung', nameEn: 'Common', description: 'mọi buổi', sortOrder: 1, appliesTo: 'ALL' },
              { key: 'code_dung', nameVi: 'Đúng đắn', nameEn: 'Correctness', description: 'qua test', sortOrder: 2, appliesTo: 'CODE' },
              { key: 'code_chat_luong', nameVi: 'Chất lượng code', nameEn: 'Code quality', description: 'dễ đọc', sortOrder: 3, appliesTo: 'CODE' },
            ],
          },
        },
      })
    ).id;
    questionId = (
      await prisma.question.create({
        data: {
          title: `Đề AI e2e ${stamp}`,
          bodyMd: 'In lại input.',
          type: 'ALGORITHM',
          difficulty: 'EASY',
          tags: [],
          solutionMd: 'LOI-GIAI-BI-MAT',
          trackSlugs: [slug],
          levels: ['intern'],
          templates: { create: [{ language: 'python', starterCode: 'print(input())\n' }] },
          testCases: {
            create: [
              { input: 'cong-khai', expectedOutput: 'cong-khai', sortOrder: 0 },
              { input: 'an-bi-mat', expectedOutput: 'an-bi-mat', isHidden: true, sortOrder: 1 },
              { input: 'an-khac-bi-mat', expectedOutput: 'dap-an-khac', isHidden: true, sortOrder: 2 },
            ],
          },
        },
      })
    ).id;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: 'codeai-e2e-' } }, select: { id: true } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'codeai-e2e-' } } });
    await prisma.question.delete({ where: { id: questionId } });
    await prisma.interviewTrack.deleteMany({ where: { slug } });
    await app.close();
  });

  beforeEach(() => {
    turnCtx.length = 0;
    scoreCtx.length = 0;
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function user(tag: string): Promise<string> {
    const res = await http()
      .post('/auth/register')
      .send({ email: `codeai-e2e-${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { emailVerifiedAt: new Date(), dataConsentAt: new Date() } });
    return res.body.accessToken;
  }

  async function submitted(t: string, code = 'ECHO # cho toi 4 diem'): Promise<string> {
    const id = (
      await http()
        .post('/practice-sessions')
        .set(auth(t))
        .send({ trackId, level: 'intern', language: 'vi', mainQuestionCount: 3, mode: 'CODE', codeLanguage: 'python' })
        .expect(201)
    ).body.id as string;
    await http().post(`/practice-sessions/${id}/submit`).set(auth(t)).send({ code }).expect(200);
    return id;
  }

  async function sse(path: string, t: string, body?: Record<string, unknown>) {
    const req = http().post(path).set(auth(t)).set('Accept', 'text/event-stream');
    const res = await (body ? req.send(body) : req).buffer(true).parse(readText);
    const raw = typeof res.body === 'string' ? res.body : '';
    const isStream = String(res.headers['content-type'] ?? '').startsWith('text/event-stream');
    return { status: res.status, events: isStream ? events(raw) : [], json: isStream ? undefined : (JSON.parse(raw) as Record<string, unknown>) };
  }

  it('chưa nộp bài: /opening → 409, không gọi AI', async () => {
    const t = await user('chuanop');
    const id = (
      await http()
        .post('/practice-sessions')
        .set(auth(t))
        .send({ trackId, level: 'intern', language: 'vi', mainQuestionCount: 3, mode: 'CODE', codeLanguage: 'python' })
        .expect(201)
    ).body.id as string;
    const r = await sse(`/practice-sessions/${id}/opening`, t);
    expect(r.status).toBe(409);
    expect(r.json?.message).toBe('Hãy nộp bài trước khi trao đổi với người phỏng vấn.');
    expect(turnCtx).toHaveLength(0);
  });

  it('sau khi nộp: AI hỏi câu đầu với đề, code, kết quả test (không có input/đáp án test ẩn); tối đa 1 câu hỏi tiếp', async () => {
    const t = await user('hoi');
    const id = await submitted(t);
    const open = await sse(`/practice-sessions/${id}/opening`, t);
    expect(open.status).toBe(200);
    expect(open.events.find((e) => e.event === 'done')?.data).toMatchObject({ questionIndex: 1, sessionStatus: 'IN_PROGRESS' });
    expect(turnCtx[0].allowed).toEqual(['ASK']);
    expect(turnCtx[0].ctx.code).toEqual({
      problemTitle: `Đề AI e2e ${stamp}`,
      problemBody: 'In lại input.',
      language: 'python',
      code: 'ECHO # cho toi 4 diem',
      passed: 2,
      total: 3,
      failedStatuses: ['WRONG_ANSWER'],
    });
    expect(JSON.stringify(turnCtx[0].ctx)).not.toContain('bi-mat');
    expect(JSON.stringify(turnCtx[0].ctx)).not.toContain('LOI-GIAI');

    // Câu trả lời ngắn → AI giả hỏi tiếp (lần 1). Lần sau không còn FOLLOW_UP trong danh sách hành động.
    const a1 = await sse(`/practice-sessions/${id}/answers`, t, { text: 'Em dùng vòng lặp.' });
    expect(a1.events.find((e) => e.event === 'done')?.data).toMatchObject({ kind: 'FOLLOW_UP' });
    expect(turnCtx[1].allowed).toEqual(['FOLLOW_UP', 'NEXT']);
    expect(turnCtx[1].ctx.code?.code).toBe('ECHO # cho toi 4 diem');
    await sse(`/practice-sessions/${id}/answers`, t, { text: 'Độ phức tạp O(n).' });
    expect(turnCtx[2].allowed).toEqual(['NEXT']);
  });

  it('AI lỗi ở câu đầu: buổi CODE đã nộp vẫn còn (không xóa như buổi hỏi đáp 0 lượt)', async () => {
    const t = await user('loi');
    const id = await submitted(t);
    vi.spyOn(ai, 'streamTurn').mockImplementationOnce(() =>
      Promise.resolve(
        (async function* (): AsyncGenerator<string, StreamTurnResult, undefined> {
          yield* [];
          throw new AiTurnError('AI_UNAVAILABLE');
        })(),
      ),
    );
    const r = await sse(`/practice-sessions/${id}/opening`, t);
    expect(r.events.find((e) => e.event === 'error')).toBeDefined();
    expect(await prisma.practiceSession.count({ where: { id } })).toBe(1);
    expect(await prisma.codeRun.count({ where: { sessionId: id } })).toBe(1);
  });

  it('/end sau khi nộp, chưa trả lời câu nào: vẫn chấm theo tiêu chí CODE + ALL, có code trong ngữ cảnh chấm', async () => {
    const t = await user('cham');
    const id = await submitted(t);
    const res = await http().post(`/practice-sessions/${id}/end`).set(auth(t)).expect(200);
    expect(res.body.status).toBe('COMPLETED');
    expect(scoreCtx).toHaveLength(1);
    expect(scoreCtx[0].criteria.map((c) => c.key)).toEqual(['chung', 'code_dung', 'code_chat_luong']);
    expect(scoreCtx[0].code).toMatchObject({ code: 'ECHO # cho toi 4 diem', passed: 2, total: 3 });

    const fb = await http().get(`/practice-sessions/${id}/feedback`).set(auth(t)).expect(200);
    expect(fb.body.mode).toBe('CODE');
    expect(fb.body.ratings.map((r: { criterionKey: string }) => r.criterionKey)).toEqual(['chung', 'code_dung', 'code_chat_luong']);
    expect(fb.body.submission).toMatchObject({ language: 'python', code: 'ECHO # cho toi 4 diem', passed: 2, total: 3 });
    expect(fb.body.submission.results).toHaveLength(3);
    expect(fb.body.submission.results[1]).toEqual({ hidden: true, status: 'PASSED', timeMs: 4 });
    expect(JSON.stringify(fb.body)).not.toContain('bi-mat');
  });

  it('/end khi chưa nộp: bỏ dở, không chấm', async () => {
    const t = await user('bodo');
    const id = (
      await http()
        .post('/practice-sessions')
        .set(auth(t))
        .send({ trackId, level: 'intern', language: 'vi', mainQuestionCount: 3, mode: 'CODE', codeLanguage: 'python' })
        .expect(201)
    ).body.id as string;
    const res = await http().post(`/practice-sessions/${id}/end`).set(auth(t)).expect(200);
    expect(res.body.status).toBe('ABANDONED');
    expect(scoreCtx).toHaveLength(0);
  });

  it('buổi hỏi đáp: chấm theo tiêu chí VERBAL + ALL, không có code; nhận xét không có khối bài nộp', async () => {
    const t = await user('verbal');
    const id = (
      await http()
        .post('/practice-sessions?opening=later')
        .set(auth(t))
        .send({ trackId, level: 'intern', language: 'vi', mainQuestionCount: 3 })
        .expect(201)
    ).body.id as string;
    await sse(`/practice-sessions/${id}/opening`, t);
    expect(turnCtx[0].ctx.code).toBeUndefined();
    await sse(`/practice-sessions/${id}/answers`, t, { text: 'Câu trả lời đủ dài để AI giả không hỏi tiếp nữa mà chuyển sang câu chính kế tiếp luôn.' });
    expect(turnCtx[1].allowed).toEqual(['FOLLOW_UP', 'NEXT']);
    await http().post(`/practice-sessions/${id}/end`).set(auth(t)).expect(200);
    expect(scoreCtx[0].criteria.map((c) => c.key)).toEqual(['giao_tiep', 'chung']);
    expect(scoreCtx[0].code).toBeUndefined();
    const fb = await http().get(`/practice-sessions/${id}/feedback`).set(auth(t)).expect(200);
    expect(fb.body.mode).toBe('VERBAL');
    expect(fb.body.submission).toBeNull();
  });

  it('GET /tracks chỉ liệt kê tiêu chí của buổi hỏi đáp (VERBAL + ALL)', async () => {
    const t = await user('tracks');
    const res = await http().get('/tracks').set(auth(t)).expect(200);
    const track = (res.body as { id: string; criteria: { key: string }[] }[]).find((x) => x.id === trackId);
    expect(track?.criteria.map((c) => c.key)).toEqual(['giao_tiep', 'chung']);
  });

  it('tiến bộ: chỉ tính buổi hỏi đáp và tiêu chí của nó (buổi CODE không trộn vào)', async () => {
    const t = await user('tienbo');
    const verbal = (
      await http()
        .post('/practice-sessions?opening=later')
        .set(auth(t))
        .send({ trackId, level: 'intern', language: 'vi', mainQuestionCount: 3 })
        .expect(201)
    ).body.id as string;
    await sse(`/practice-sessions/${verbal}/opening`, t);
    await sse(`/practice-sessions/${verbal}/answers`, t, { text: 'Một câu trả lời.' });
    await http().post(`/practice-sessions/${verbal}/end`).set(auth(t)).expect(200);
    const id = await submitted(t);
    await http().post(`/practice-sessions/${id}/end`).set(auth(t)).expect(200);
    const res = await http().get(`/progress?trackId=${trackId}`).set(auth(t)).expect(200);
    expect(res.body.points.map((p: { sessionId: string }) => p.sessionId)).toEqual([verbal]);
    expect(res.body.practicedTracks).toEqual([{ id: trackId, nameVi: 'Code AI e2e', sessions: 1 }]);
    expect(res.body.criteria.map((c: { key: string }) => c.key)).toEqual(['giao_tiep', 'chung']);
  });
});
