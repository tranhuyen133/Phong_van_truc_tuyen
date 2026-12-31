import { INestApplication, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { CODE_RUNNER, type CodeRunner } from '../src/code-round/code-runner.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import type { RunResult } from '../src/runner/run-result.js';

/**
 * Vòng code T2 (spec vong-code): tạo buổi CODE, xem đề, chạy thử, nộp bài. Runner thay bằng bản giả theo kịch bản:
 * code chứa ECHO → in lại input; SAI → in "sai"; LOI → lỗi chạy; BAN → máy chấm bận.
 * Đề riêng của test gắn với vị trí riêng (không đụng 12 đề mẫu): output mong đợi = input, trừ một test ẩn.
 */
class ScriptedRunner implements CodeRunner {
  calls: Array<{ language: string; code: string; inputs: string[] }> = [];
  async run(language: string, code: string, inputs: string[]): Promise<RunResult[]> {
    this.calls.push({ language, code, inputs });
    if (code.includes('BAN')) throw new ServiceUnavailableException('Máy chấm đang bận, bạn thử lại sau vài giây.');
    return inputs.map((input) => {
      if (code.includes('LOI')) return { status: 'RUNTIME_ERROR', stdout: '', stderr: 'Traceback: loi', timeMs: 3, truncated: false };
      return { status: 'OK', stdout: code.includes('ECHO') ? `${input}\n` : 'sai\n', stderr: '', timeMs: 3, truncated: false };
    });
  }
}

describe('Vòng code (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const runner = new ScriptedRunner();
  const stamp = Date.now();
  const slug = `e2e-code-${stamp}`;
  const slugTrong = `e2e-code-trong-${stamp}`;
  let trackId = '';
  let trackTrongId = '';
  let questionId = '';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CODE_RUNNER)
      .useValue(runner)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);

    trackId = (
      await prisma.interviewTrack.create({ data: { industry: 'e2e', slug, nameVi: 'Code e2e', nameEn: 'Code e2e', levels: ['intern'] } })
    ).id;
    trackTrongId = (
      await prisma.interviewTrack.create({
        data: { industry: 'e2e', slug: slugTrong, nameVi: 'Không đề', nameEn: 'No problems', levels: ['intern'] },
      })
    ).id;
    questionId = (
      await prisma.question.create({
        data: {
          title: `Đề e2e ${stamp}`,
          bodyMd: 'In lại input.',
          type: 'ALGORITHM',
          difficulty: 'EASY',
          tags: [],
          solutionMd: 'LOI-GIAI-BI-MAT',
          trackSlugs: [slug],
          levels: ['intern'],
          templates: {
            create: [
              { language: 'python', starterCode: 'print(input())  # khoi dau python\n' },
              { language: 'javascript', starterCode: '// khoi dau js\n' },
            ],
          },
          testCases: {
            create: [
              { input: 'cong-khai-1', expectedOutput: 'cong-khai-1', sortOrder: 0 },
              { input: 'cong-khai-2', expectedOutput: 'cong-khai-2', sortOrder: 1 },
              { input: 'an-1-bi-mat', expectedOutput: 'an-1-bi-mat', isHidden: true, sortOrder: 2 },
              { input: 'an-2-bi-mat', expectedOutput: 'dap-an-an-khac', isHidden: true, sortOrder: 3 },
            ],
          },
        },
      })
    ).id;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: 'vongcode-e2e-' } }, select: { id: true } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'vongcode-e2e-' } } });
    await prisma.question.delete({ where: { id: questionId } });
    await prisma.interviewTrack.deleteMany({ where: { slug: { in: [slug, slugTrong] } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function user(tag: string): Promise<string> {
    const res = await http()
      .post('/auth/register')
      .send({ email: `vongcode-e2e-${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    await prisma.user.update({
      where: { id: res.body.user.id },
      data: { emailVerifiedAt: new Date(), dataConsentAt: new Date() },
    });
    return res.body.accessToken;
  }

  const codeBody = (over: Record<string, unknown> = {}) => ({
    trackId,
    level: 'intern',
    language: 'vi',
    mainQuestionCount: 3,
    mode: 'CODE',
    codeLanguage: 'python',
    ...over,
  });

  async function codeSession(token: string, over: Record<string, unknown> = {}): Promise<string> {
    const res = await http().post('/practice-sessions').set(auth(token)).send(codeBody(over)).expect(201);
    return res.body.id;
  }

  describe('tạo buổi', () => {
    it('CODE: 201, mode CODE, 3 câu chính, chưa có lượt AI nào, không gọi AI', async () => {
      const t = await user('tao');
      const res = await http().post('/practice-sessions').set(auth(t)).send(codeBody({ mainQuestionCount: 8 })).expect(201);
      expect(res.body).toMatchObject({ mode: 'CODE', codeLanguage: 'python', mainQuestionCount: 3, status: 'IN_PROGRESS', turns: [] });
      const usage = await prisma.aiUsage.count({ where: { sessionId: res.body.id } });
      expect(usage).toBe(0);
    });

    it('buổi hỏi đáp không gửi mode vẫn là VERBAL', async () => {
      const t = await user('verbal');
      const res = await http()
        .post('/practice-sessions?opening=later')
        .set(auth(t))
        .send({ trackId, level: 'intern', language: 'vi', mainQuestionCount: 3 })
        .expect(201);
      expect(res.body.mode).toBe('VERBAL');
      expect(res.body.codeLanguage).toBeNull();
    });

    it('CODE thiếu ngôn ngữ lập trình hoặc ngôn ngữ lạ → 400; mode lạ → 400', async () => {
      const t = await user('sai');
      await http().post('/practice-sessions').set(auth(t)).send(codeBody({ codeLanguage: undefined })).expect(400);
      await http().post('/practice-sessions').set(auth(t)).send(codeBody({ codeLanguage: 'java' })).expect(400);
      await http().post('/practice-sessions').set(auth(t)).send(codeBody({ mode: 'VIDEO' })).expect(400);
    });

    it('vị trí chưa có đề → 422 và không trừ lượt ngày', async () => {
      const t = await user('khongde');
      const res = await http().post('/practice-sessions').set(auth(t)).send(codeBody({ trackId: trackTrongId })).expect(422);
      expect(res.body.message).toBe('Chưa có đề cho vị trí và cấp độ này');
      const quota = await http().get('/me/practice-quota').set(auth(t)).expect(200);
      expect(quota.body.usedToday).toBe(0);
    });
  });

  describe('GET /practice-sessions/:id/problem', () => {
    it('trả đề, code khởi đầu đúng ngôn ngữ, test công khai; không trả test ẩn hay lời giải', async () => {
      const t = await user('de');
      const id = await codeSession(t, { codeLanguage: 'javascript' });
      const res = await http().get(`/practice-sessions/${id}/problem`).set(auth(t)).expect(200);
      expect(res.body).toMatchObject({
        title: `Đề e2e ${stamp}`,
        bodyMd: 'In lại input.',
        difficulty: 'EASY',
        language: 'javascript',
        starterCode: '// khoi dau js\n',
        publicTests: [
          { input: 'cong-khai-1', expectedOutput: 'cong-khai-1' },
          { input: 'cong-khai-2', expectedOutput: 'cong-khai-2' },
        ],
        hiddenTestCount: 2,
        runsUsed: 0,
        runsLimit: 30,
        submission: null,
        lastRunCode: null,
        lastRun: null,
      });
      const session = await prisma.practiceSession.findUniqueOrThrow({ where: { id } });
      expect(new Date(res.body.deadlineAt).getTime()).toBe(session.startedAt.getTime() + 45 * 60 * 1000);
      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain('bi-mat');
      expect(raw).not.toContain('LOI-GIAI');
    });

    it('buổi hỏi đáp → 409; buổi người khác → 404', async () => {
      const t = await user('de-verbal');
      const verbal = await http()
        .post('/practice-sessions?opening=later')
        .set(auth(t))
        .send({ trackId, level: 'intern', language: 'vi', mainQuestionCount: 3 })
        .expect(201);
      await http().get(`/practice-sessions/${verbal.body.id}/problem`).set(auth(t)).expect(409);
      const id = await codeSession(t);
      const other = await user('de-khac');
      await http().get(`/practice-sessions/${id}/problem`).set(auth(other)).expect(404);
      await http().post(`/practice-sessions/${id}/runs`).set(auth(other)).send({ code: 'ECHO' }).expect(404);
      await http().post(`/practice-sessions/${id}/submit`).set(auth(other)).send({ code: 'ECHO' }).expect(404);
    });
  });

  describe('POST /practice-sessions/:id/runs', () => {
    it('chạy test công khai: Đạt/Sai/Lỗi, có output thật; lưu lần chạy; lastRunCode cập nhật', async () => {
      const t = await user('chay');
      const id = await codeSession(t);
      runner.calls = [];
      const ok = await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'ECHO' }).expect(200);
      expect(runner.calls).toEqual([{ language: 'python', code: 'ECHO', inputs: ['cong-khai-1', 'cong-khai-2'] }]);
      expect(ok.body).toMatchObject({ kind: 'RUN', passed: 2, total: 2 });
      expect(ok.body.results[0]).toMatchObject({
        hidden: false,
        input: 'cong-khai-1',
        expectedOutput: 'cong-khai-1',
        stdout: 'cong-khai-1\n',
        status: 'PASSED',
      });

      const sai = await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'SAI' }).expect(200);
      expect(sai.body).toMatchObject({ passed: 0, total: 2 });
      expect(sai.body.results[0].status).toBe('WRONG_ANSWER');

      const loi = await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'LOI' }).expect(200);
      expect(loi.body.results[0]).toMatchObject({ status: 'RUNTIME_ERROR', stderr: 'Traceback: loi' });

      const p = await http().get(`/practice-sessions/${id}/problem`).set(auth(t)).expect(200);
      expect(p.body).toMatchObject({ runsUsed: 3, lastRunCode: 'LOI' });
      // Tải lại trang vẫn thấy kết quả lần chạy gần nhất (chỉ test công khai, như lúc chạy).
      expect(p.body.lastRun).toMatchObject({ kind: 'RUN', passed: 0, total: 2 });
      expect(p.body.lastRun.results[0]).toMatchObject({ hidden: false, status: 'RUNTIME_ERROR', stderr: 'Traceback: loi' });
    });

    it('code rỗng hoặc quá 20.000 ký tự → 400, không gọi runner', async () => {
      const t = await user('chay-sai');
      const id = await codeSession(t);
      runner.calls = [];
      await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: '' }).expect(400);
      await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'x'.repeat(20_001) }).expect(400);
      await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'ECHO', khac: 1 }).expect(400);
      expect(runner.calls).toHaveLength(0);
    });

    it('lần chạy thứ 31 → 429', async () => {
      const t = await user('chay-30');
      const id = await codeSession(t);
      await prisma.codeRun.createMany({
        data: Array.from({ length: 30 }, () => ({ sessionId: id, kind: 'RUN' as const, language: 'python', code: 'x', passed: 0, total: 2, results: [] })),
      });
      const res = await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'ECHO' }).expect(429);
      expect(res.body.message).toBe('Bạn đã chạy thử 30 lần trong buổi này. Hãy nộp bài.');
    });

    it('máy chấm bận → 503, không lưu lần chạy', async () => {
      const t = await user('ban');
      const id = await codeSession(t);
      const res = await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'BAN' }).expect(503);
      expect(res.body.message).toBe('Máy chấm đang bận, bạn thử lại sau vài giây.');
      expect(await prisma.codeRun.count({ where: { sessionId: id } })).toBe(0);
    });
  });

  describe('POST /practice-sessions/:id/submit', () => {
    it('chạy cả test ẩn; test ẩn chỉ có trạng thái; nộp lần hai và chạy thử sau khi nộp → 409', async () => {
      const t = await user('nop');
      const id = await codeSession(t);
      runner.calls = [];
      const res = await http().post(`/practice-sessions/${id}/submit`).set(auth(t)).send({ code: 'ECHO' }).expect(200);
      expect(runner.calls[0].inputs).toEqual(['cong-khai-1', 'cong-khai-2', 'an-1-bi-mat', 'an-2-bi-mat']);
      expect(res.body).toMatchObject({ kind: 'SUBMIT', passed: 3, total: 4 });
      expect(res.body.results[2]).toEqual({ hidden: true, status: 'PASSED', timeMs: 3 });
      expect(res.body.results[3]).toEqual({ hidden: true, status: 'WRONG_ANSWER', timeMs: 3 });
      const raw = JSON.stringify(res.body);
      expect(raw).not.toContain('bi-mat');
      expect(raw).not.toContain('dap-an-an-khac');

      await http().post(`/practice-sessions/${id}/submit`).set(auth(t)).send({ code: 'ECHO' }).expect(409);
      await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'ECHO' }).expect(409);

      const p = await http().get(`/practice-sessions/${id}/problem`).set(auth(t)).expect(200);
      expect(p.body.submission).toMatchObject({ code: 'ECHO', passed: 3, total: 4 });
      expect(JSON.stringify(p.body)).not.toContain('bi-mat');
      const saved = await prisma.codeRun.findFirstOrThrow({ where: { sessionId: id, kind: 'SUBMIT' } });
      expect(JSON.stringify(saved.results)).not.toContain('bi-mat');
    });

    it('nộp hai yêu cầu cùng lúc → đúng một bài nộp được lưu', async () => {
      const t = await user('nop-dong-thoi');
      const id = await codeSession(t);
      const [a, b] = await Promise.all([
        http().post(`/practice-sessions/${id}/submit`).set(auth(t)).send({ code: 'ECHO' }),
        http().post(`/practice-sessions/${id}/submit`).set(auth(t)).send({ code: 'ECHO' }),
      ]);
      expect([a.status, b.status].sort((x, y) => x - y)).toEqual([200, 409]);
      expect(await prisma.codeRun.count({ where: { sessionId: id, kind: 'SUBMIT' } })).toBe(1);
    });

    it('xóa buổi → các lần chạy của buổi bị xóa theo', async () => {
      const t = await user('xoa');
      const id = await codeSession(t);
      await http().post(`/practice-sessions/${id}/runs`).set(auth(t)).send({ code: 'ECHO' }).expect(200);
      await http().delete(`/practice-sessions/${id}`).set(auth(t)).expect(204);
      expect(await prisma.codeRun.count({ where: { sessionId: id } })).toBe(0);
    });
  });
});
