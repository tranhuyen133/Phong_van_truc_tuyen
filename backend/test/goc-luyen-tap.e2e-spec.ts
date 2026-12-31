import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** Spec goc-luyen-tap, giai đoạn 1: nhận xét có hội thoại, mốc giờ, lời giải; luyện lại; tiến bộ buổi code. */
describe('Góc luyện tập (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let ai: AiService;
  const tag = randomUUID().slice(0, 8);
  const slug = `goc-${tag}`;
  let trackId = '';
  let questionId = '';
  const start = new Date('2026-12-20T03:00:00.000Z');
  const at = (sec: number) => new Date(start.getTime() + sec * 1000);

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    ai = mod.get(AiService);
    trackId = (
      await prisma.interviewTrack.create({
        data: {
          industry: 'e2e',
          slug,
          nameVi: 'Góc luyện e2e',
          nameEn: 'Practice e2e',
          levels: ['intern'],
          criteria: {
            create: [
              { key: 'noi', nameVi: 'Nói', nameEn: 'Speak', description: 'd', sortOrder: 0, appliesTo: 'VERBAL' },
              { key: 'dung', nameVi: 'Đúng', nameEn: 'Correct', description: 'd', sortOrder: 1, appliesTo: 'CODE' },
            ],
          },
        },
      })
    ).id;
    questionId = (
      await prisma.question.create({
        data: {
          title: `Đề góc ${tag}`,
          bodyMd: 'In lại input.',
          type: 'ALGORITHM',
          difficulty: 'EASY',
          tags: [],
          trackSlugs: [slug],
          levels: ['intern'],
          verifiedAt: new Date(),
          templates: { create: [{ language: 'python', starterCode: '' }] },
          references: {
            create: [
              { language: 'python', code: 'LOI-GIAI-PY' },
              { language: 'javascript', code: 'LOI-GIAI-JS' },
            ],
          },
          testCases: { create: [{ input: 'an-bi-mat', expectedOutput: 'x', isHidden: true }] },
        },
      })
    ).id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: `goc-${tag}-` } } });
    await prisma.question.delete({ where: { id: questionId } });
    await prisma.interviewTrack.deleteMany({ where: { slug } });
    await app.close();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await prisma.question.update({ where: { id: questionId }, data: { active: true, verifiedAt: new Date() } });
    await prisma.interviewTrack.update({ where: { id: trackId }, data: { active: true } });
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function user() {
    const res = await http()
      .post('/auth/register')
      .send({ email: `goc-${tag}-${randomUUID()}@test.vn`, name: 'Người luyện', password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { emailVerifiedAt: new Date(), dataConsentAt: new Date() } });
    return { token: res.body.accessToken as string, id: res.body.user.id as string };
  }

  async function addSession(userId: string, mode: 'VERBAL' | 'CODE', over: { status?: 'COMPLETED' | 'IN_PROGRESS' } = {}) {
    const status = over.status ?? 'COMPLETED';
    const key = mode === 'CODE' ? 'dung' : 'noi';
    return prisma.practiceSession.create({
      data: {
        userId,
        trackId,
        level: 'intern',
        language: 'vi',
        mainQuestionCount: mode === 'CODE' ? 3 : 5,
        mode,
        status,
        startedAt: start,
        endedAt: status === 'COMPLETED' ? at(600) : null,
        jdText: mode === 'VERBAL' ? 'JD bí mật' : null,
        resumeSnapshot: mode === 'VERBAL' ? 'Tóm tắt CV' : null,
        ...(mode === 'CODE'
          ? {
              questionId,
              codeLanguage: 'python',
              codeRuns: { create: { kind: 'SUBMIT', language: 'python', code: 'print(1)', passed: 0, total: 1, results: [{ hidden: true, status: 'WRONG_ANSWER', timeMs: 1 }] } },
            }
          : {}),
        turns: {
          create: [
            { seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: 'REST là gì?', createdAt: at(5) },
            { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Là kiểu  thiết kế\nAPI theo tài nguyên.', createdAt: at(75) },
          ],
        },
        ...(status === 'COMPLETED'
          ? {
              feedback: {
                create: {
                  ratings: [
                    { criterionKey: key, score: 3, reason: 'r', evidence: 'kiểu thiết kế API' },
                    { criterionKey: 'khac', score: 2, reason: 'r', evidence: 'câu không có thật' },
                    { criterionKey: 'trong', score: 2, reason: 'r', evidence: '' },
                    { criterionKey: 'cua-ai', score: 2, reason: 'r', evidence: 'REST là gì?' },
                  ],
                  strengths: ['s'],
                  improvements: ['a', 'b', 'c'],
                },
              },
            }
          : {}),
      },
    });
  }

  describe('GET feedback', () => {
    it('có đủ lượt kèm giây từ đầu buổi, thời lượng; mốc tiêu chí trỏ đúng lượt của người luyện', async () => {
      const u = await user();
      const s = await addSession(u.id, 'VERBAL');
      const { body } = await http().get(`/practice-sessions/${s.id}/feedback`).set(auth(u.token)).expect(200);
      expect(body.turns).toEqual([
        { seq: 1, speaker: 'AI', kind: 'QUESTION', text: 'REST là gì?', offsetSec: 5 },
        { seq: 2, speaker: 'USER', kind: 'ANSWER', text: 'Là kiểu  thiết kế\nAPI theo tài nguyên.', offsetSec: 75 },
      ]);
      expect(body.durationSec).toBe(600);
      // Khớp dù khác khoảng trắng; không khớp, trống, hay chỉ có trong lời AI → null.
      expect(body.ratings.map((r: { turnSeq: number | null }) => r.turnSeq)).toEqual([2, null, null, null]);
      expect(body.referenceSolution).toBeNull();
      expect(body.problemTitle).toBeNull();
    });

    it('buổi code: lời giải đúng ngôn ngữ đã dùng, không kèm ngôn ngữ khác hay test ẩn', async () => {
      const u = await user();
      const s = await addSession(u.id, 'CODE');
      const res = await http().get(`/practice-sessions/${s.id}/feedback`).set(auth(u.token)).expect(200);
      expect(res.body.referenceSolution).toEqual({ language: 'python', code: 'LOI-GIAI-PY' });
      expect(res.body.problemTitle).toBe(`Đề góc ${tag}`);
      expect(res.text).not.toContain('LOI-GIAI-JS');
      expect(res.text).not.toContain('an-bi-mat');
    });

    it('đáp án chưa kiểm → null; buổi chưa xong → 409 và không lộ lời giải ở đâu; người khác → 404', async () => {
      const u = await user();
      const s = await addSession(u.id, 'CODE');
      await prisma.question.update({ where: { id: questionId }, data: { verifiedAt: null } });
      const res = await http().get(`/practice-sessions/${s.id}/feedback`).set(auth(u.token)).expect(200);
      expect(res.body.referenceSolution).toBeNull();

      await prisma.question.update({ where: { id: questionId }, data: { verifiedAt: new Date() } });
      const running = await addSession(u.id, 'CODE', { status: 'IN_PROGRESS' });
      const fb = await http().get(`/practice-sessions/${running.id}/feedback`).set(auth(u.token)).expect(409);
      const detail = await http().get(`/practice-sessions/${running.id}`).set(auth(u.token)).expect(200);
      const problem = await http().get(`/practice-sessions/${running.id}/problem`).set(auth(u.token)).expect(200);
      for (const r of [fb, detail, problem]) expect(r.text).not.toContain('LOI-GIAI');

      const other = await user();
      await http().get(`/practice-sessions/${s.id}/feedback`).set(auth(other.token)).expect(404);
    });
  });

  describe('POST retry', () => {
    const retry = (id: string, token: string) => http().post(`/practice-sessions/${id}/retry`).set(auth(token));

    it('cần đăng nhập; buổi người khác 404; buổi đang diễn ra 409', async () => {
      const u = await user();
      const s = await addSession(u.id, 'VERBAL');
      await http().post(`/practice-sessions/${s.id}/retry`).expect(401);
      await retry(s.id, (await user()).token).expect(404);
      // Vừa bắt đầu (chưa quá 24 giờ) thì mới còn là "đang diễn ra".
      const running = await addSession(u.id, 'VERBAL', { status: 'IN_PROGRESS' });
      await prisma.practiceSession.update({ where: { id: running.id }, data: { startedAt: new Date() } });
      await retry(running.id, u.token).expect(409);
    });

    it('hỏi đáp: buổi mới cùng thiết lập, chép JD và tóm tắt CV, trừ một lượt, không gọi AI', async () => {
      const u = await user();
      const s = await addSession(u.id, 'VERBAL');
      const stream = vi.spyOn(ai, 'streamTurn');
      const { body } = await retry(s.id, u.token).expect(201);
      expect(body).toMatchObject({ mode: 'VERBAL', level: 'intern', language: 'vi', mainQuestionCount: 5, status: 'IN_PROGRESS', hasJd: true, hasResume: true, turns: [] });
      expect(body.id).not.toBe(s.id);
      const row = await prisma.practiceSession.findUniqueOrThrow({ where: { id: body.id } });
      expect(row).toMatchObject({ jdText: 'JD bí mật', resumeSnapshot: 'Tóm tắt CV', trackId });
      const q = await http().get('/me/practice-quota').set(auth(u.token)).expect(200);
      expect(q.body.usedToday).toBe(1);
      expect(stream).not.toHaveBeenCalled();
    });

    it('buổi code: đúng đề cũ và ngôn ngữ cũ; đề hoặc vị trí đã tắt → 422, không trừ lượt', async () => {
      const u = await user();
      const s = await addSession(u.id, 'CODE');
      const { body } = await retry(s.id, u.token).expect(201);
      const row = await prisma.practiceSession.findUniqueOrThrow({ where: { id: body.id } });
      expect(row).toMatchObject({ mode: 'CODE', questionId, codeLanguage: 'python' });

      await prisma.question.update({ where: { id: questionId }, data: { active: false } });
      await retry(s.id, u.token).expect(422);
      await prisma.question.update({ where: { id: questionId }, data: { active: true } });
      await prisma.interviewTrack.update({ where: { id: trackId }, data: { active: false } });
      await retry(s.id, u.token).expect(422);
      const q = await http().get('/me/practice-quota').set(auth(u.token)).expect(200);
      expect(q.body.usedToday).toBe(1);
    });

    it('đi chung cửa với tạo buổi: chưa đồng ý 403, quá ngân sách 503, hết lượt 429', async () => {
      const u = await user();
      const s = await addSession(u.id, 'VERBAL');
      await prisma.user.update({ where: { id: u.id }, data: { dataConsentAt: null } });
      await retry(s.id, u.token).expect(403);
      await prisma.user.update({ where: { id: u.id }, data: { dataConsentAt: new Date() } });

      const over = vi.spyOn(ai, 'isOverBudget').mockResolvedValue(true);
      await retry(s.id, u.token).expect(503);
      over.mockRestore();

      const { limit } = (await http().get('/me/practice-quota').set(auth(u.token)).expect(200)).body as { limit: number };
      for (let i = 0; i < limit; i++) {
        const { body } = await retry(s.id, u.token).expect(201);
        // Các lần luyện lại cách nhau hơn 10 giây: gần hơn thì bị coi là bấm đúp.
        await prisma.practiceSession.update({ where: { id: body.id }, data: { startedAt: new Date(Date.now() - 60_000) } });
      }
      await retry(s.id, u.token).expect(429);
    });

    it('bấm đúp (hai yêu cầu cùng lúc): chỉ một buổi mới, yêu cầu kia 409', async () => {
      const u = await user();
      const s = await addSession(u.id, 'VERBAL');
      const codes = (await Promise.all([retry(s.id, u.token), retry(s.id, u.token)])).map((r) => r.status).sort((a, b) => a - b);
      expect(codes).toEqual([201, 409]);
      expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(2);
    });

    it('yêu cầu thứ hai đến ngay sau khi yêu cầu đầu đã xong: vẫn 409, không trừ thêm lượt; quá 10 giây thì luyện lại được', async () => {
      const u = await user();
      const s = await addSession(u.id, 'VERBAL');
      const first = (await retry(s.id, u.token).expect(201)).body as { id: string };
      const second = await retry(s.id, u.token).expect(409);
      expect(second.body.message).toContain('vừa được tạo');
      expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(2);
      const used = async () => (await http().get('/me/practice-quota').set(auth(u.token)).expect(200)).body.usedToday as number;
      expect(await used()).toBe(1);

      await prisma.practiceSession.update({ where: { id: first.id }, data: { startedAt: new Date(Date.now() - 11_000) } });
      await retry(s.id, u.token).expect(201);
      expect(await used()).toBe(2);
    });
  });

  describe('GET /progress theo loại buổi', () => {
    it('mode=CODE chỉ tính buổi code với tiêu chí code; không kèm mode thì như cũ; mode lạ 400', async () => {
      const u = await user();
      const verbal = await addSession(u.id, 'VERBAL');
      const code = await addSession(u.id, 'CODE');
      const c = (await http().get('/progress?mode=CODE').set(auth(u.token)).expect(200)).body;
      expect(c.points.map((p: { sessionId: string }) => p.sessionId)).toEqual([code.id]);
      expect(c.criteria).toEqual([{ key: 'dung', name: 'Đúng' }]);
      expect(c.practicedTracks).toEqual([{ id: trackId, slug, nameVi: 'Góc luyện e2e', sessions: 1 }]);
      expect(c.track.slug).toBe(slug);
      for (const path of ['/progress', '/progress?mode=VERBAL']) {
        const v = (await http().get(path).set(auth(u.token)).expect(200)).body;
        expect(v.points.map((p: { sessionId: string }) => p.sessionId)).toEqual([verbal.id]);
        expect(v.criteria).toEqual([{ key: 'noi', name: 'Nói' }]);
      }
      await http().get('/progress?mode=KHAC').set(auth(u.token)).expect(400);
    });
  });
});
