import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { aiConfigFromEnv } from '../src/ai/ai-config.js';
import { AI_CONFIG } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Cần Postgres đã migrate + seed (pnpm db:migrate && pnpm db:seed).
// Email tiền tố riêng: auth.e2e-spec xóa mọi email bắt đầu bằng 'e2e-' khi chạy song song.
describe('Luyện tập (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const password = 'Matkhau@123';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: 'luyentap-e2e-' } }, select: { id: true } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: 'luyentap-e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function newUser(tag: string): Promise<{ token: string; id: string }> {
    const res = await http()
      .post('/auth/register')
      .send({ email: `luyentap-e2e-${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password, ageConfirmed: true })
      .expect(201);
    await prisma.user.update({ where: { id: res.body.user.id }, data: { emailVerifiedAt: new Date() } });
    return { token: res.body.accessToken, id: res.body.user.id };
  }

  describe('GET /tracks', () => {
    it('cần đăng nhập', () => http().get('/tracks').expect(401));

    it('trả vị trí backend và frontend từ seed, mỗi vị trí có cấp độ và tiêu chí', async () => {
      const { token } = await newUser('tracks');
      const res = await http().get('/tracks').set('Authorization', `Bearer ${token}`).expect(200);
      const slugs = res.body.map((t: { slug: string }) => t.slug);
      expect(slugs).toEqual(expect.arrayContaining(['backend', 'frontend']));
      const backend = res.body.find((t: { slug: string }) => t.slug === 'backend');
      expect(backend).toMatchObject({
        id: expect.any(String),
        industry: 'it',
        nameVi: expect.any(String),
        levels: ['intern', 'fresher', 'junior'],
      });
      expect(backend.criteria).toHaveLength(4);
      expect(backend.criteria[0]).toMatchObject({ key: expect.any(String), nameVi: expect.any(String) });
    });
  });

  describe('POST /me/consent', () => {
    it('ghi thời điểm đồng ý xử lý dữ liệu', async () => {
      const { token, id } = await newUser('consent');
      const res = await http().post('/me/consent').set('Authorization', `Bearer ${token}`).expect(200);
      expect(res.body.dataConsentAt).toEqual(expect.any(String));
      const saved = await prisma.user.findUniqueOrThrow({ where: { id } });
      expect(saved.dataConsentAt).toBeInstanceOf(Date);
    });
  });

  // ===== Buổi luyện =====
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  let backendTrackId = '';

  async function consentedUser(tag: string) {
    const u = await newUser(tag);
    await http().post('/me/consent').set(auth(u.token)).expect(200);
    if (!backendTrackId) {
      const tracks = await http().get('/tracks').set(auth(u.token)).expect(200);
      backendTrackId = tracks.body.find((t: { slug: string }) => t.slug === 'backend').id;
    }
    return u;
  }

  const body = (over: Record<string, unknown> = {}) => ({
    trackId: backendTrackId,
    level: 'fresher',
    language: 'vi',
    mainQuestionCount: 3,
    ...over,
  });

  const LONG = 'Mình dùng Redis làm cache cho API danh sách sản phẩm, đặt TTL 5 phút và xóa cache khi admin sửa sản phẩm, nhờ vậy thời gian phản hồi giảm từ 800ms xuống 120ms.';

  describe('POST /practice-sessions', () => {
    it('chưa đồng ý xử lý dữ liệu: 403', async () => {
      const u = await newUser('noconsent');
      const tracks = await http().get('/tracks').set(auth(u.token)).expect(200);
      await http()
        .post('/practice-sessions')
        .set(auth(u.token))
        .send({ ...body(), trackId: tracks.body[0].id })
        .expect(403);
    });

    it('hợp lệ: 201, có id và câu hỏi đầu tiên của AI; không trả jd_text', async () => {
      const u = await consentedUser('create');
      const res = await http()
        .post('/practice-sessions')
        .set(auth(u.token))
        .send(body({ jdText: 'Tuyển backend Node.js' }))
        .expect(201);
      expect(res.body).toMatchObject({ id: expect.any(String), status: 'IN_PROGRESS', currentQuestion: 1, mainQuestionCount: 3 });
      expect(res.body.turns).toHaveLength(1);
      expect(res.body.turns[0]).toMatchObject({ speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: expect.any(String) });
      expect(JSON.stringify(res.body)).not.toMatch(/jdText|jd_text|Tuyển backend/);
      const usage = await prisma.aiUsage.count({ where: { sessionId: res.body.id, purpose: 'TURN' } });
      expect(usage).toBe(1);
    });

    it('sai dữ liệu: 400 (số câu ngoài 3–8, cấp độ không có trong vị trí)', async () => {
      const u = await consentedUser('bad');
      await http().post('/practice-sessions').set(auth(u.token)).send(body({ mainQuestionCount: 9 })).expect(400);
      await http().post('/practice-sessions').set(auth(u.token)).send(body({ level: 'senior' })).expect(400);
    });

    it('buổi thứ 4 trong ngày: 429; sang ngày mới tạo được', async () => {
      const u = await consentedUser('quota');
      for (let i = 0; i < 3; i++) await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
      await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(429);
      const quota = await http().get('/me/practice-quota').set(auth(u.token)).expect(200);
      expect(quota.body).toEqual({ limit: 3, usedToday: 3, remaining: 0 });

      // Giả lập sang ngày mới: lượt đã dùng thuộc về ngày hôm qua (bảng practice_daily_usage).
      await prisma.practiceDailyUsage.updateMany({
        where: { userId: u.id },
        data: { day: new Date(Date.now() - 26 * 60 * 60 * 1000) },
      });
      await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
    });

    it('FR-05: buổi đã xóa vẫn được tính (xóa một buổi hay xóa toàn bộ đều không lấy lại lượt)', async () => {
      const u = await consentedUser('quota-xoa');
      const ids: string[] = [];
      for (let i = 0; i < 3; i++) {
        const res = await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
        ids.push(res.body.id as string);
      }
      await http().delete(`/practice-sessions/${ids[0]}`).set(auth(u.token)).expect(204);
      await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(429);

      await http().delete('/me/practice-data').set(auth(u.token)).expect(204);
      await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(429);
      const quota = await http().get('/me/practice-quota').set(auth(u.token)).expect(200);
      expect(quota.body).toEqual({ limit: 3, usedToday: 3, remaining: 0 });
    });

    it('FR-05: 6 yêu cầu tạo buổi cùng lúc chỉ tạo đúng 3 buổi, còn lại 429', async () => {
      const u = await consentedUser('quota-dong-thoi');
      const results = await Promise.all(
        Array.from({ length: 6 }, () => http().post('/practice-sessions').set(auth(u.token)).send(body())),
      );
      const statuses = results.map((r) => r.status).sort((a, b) => a - b);
      expect(statuses).toEqual([201, 201, 201, 429, 429, 429]);
      expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(3);
    });
  });

  describe('trả lời, hỏi tiếp, kết thúc, nhận xét', () => {
    it('đi hết buổi: một câu chính không quá 2 câu hỏi tiếp; hết câu thì COMPLETED và có nhận xét', async () => {
      const u = await consentedUser('flow');
      const created = await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
      const id = created.body.id as string;

      let detail = created.body;
      for (let i = 0; i < 12 && detail.status === 'IN_PROGRESS'; i++) {
        const res = await http().post(`/practice-sessions/${id}/answers`).set(auth(u.token)).send({ text: 'Ngắn' });
        expect(res.status).toBe(200);
        detail = res.body;
      }
      expect(detail.status).toBe('COMPLETED');
      const follow = new Map<number, number>();
      for (const t of detail.turns) {
        if (t.kind === 'FOLLOW_UP') follow.set(t.questionIndex, (follow.get(t.questionIndex) ?? 0) + 1);
      }
      for (const n of follow.values()) expect(n).toBeLessThanOrEqual(2);
      expect(detail.turns.at(-1).kind).toBe('CLOSING');

      const fb = await http().get(`/practice-sessions/${id}/feedback`).set(auth(u.token)).expect(200);
      expect(fb.body.ratings).toHaveLength(4);
      for (const r of fb.body.ratings) {
        expect([1, 2, 3, 4]).toContain(r.score);
        expect(r.reason).toEqual(expect.any(String));
        expect(r.name).toEqual(expect.any(String));
      }
      expect(fb.body.improvements).toHaveLength(3);

      await http().post(`/practice-sessions/${id}/answers`).set(auth(u.token)).send({ text: 'Thêm' }).expect(409);
      // FR-07 spec Q5: /end gọi lại an toàn — buổi đã COMPLETED trả 200 với kết quả có sẵn (trước đây 409).
      const again = await http().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      expect(again.body.status).toBe('COMPLETED');
    });

    it('câu trả lời rỗng hoặc dài quá 4.000 ký tự: 400', async () => {
      const u = await consentedUser('len');
      const { body: s } = await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
      await http().post(`/practice-sessions/${s.id}/answers`).set(auth(u.token)).send({ text: '   ' }).expect(400);
      await http().post(`/practice-sessions/${s.id}/answers`).set(auth(u.token)).send({ text: 'a'.repeat(4001) }).expect(400);
    });

    it('kết thúc sớm sau khi đã trả lời: chấm điểm; nhận xét trước khi chấm: 409', async () => {
      const u = await consentedUser('end');
      const { body: s } = await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
      await http().get(`/practice-sessions/${s.id}/feedback`).set(auth(u.token)).expect(409);
      await http().post(`/practice-sessions/${s.id}/answers`).set(auth(u.token)).send({ text: LONG }).expect(200);
      const ended = await http().post(`/practice-sessions/${s.id}/end`).set(auth(u.token)).expect(200);
      expect(ended.body.status).toBe('COMPLETED');
      await http().get(`/practice-sessions/${s.id}/feedback`).set(auth(u.token)).expect(200);
    });

    it('danh sách buổi của mình, mới nhất trước, có điểm trung bình khi đã chấm', async () => {
      const u = await consentedUser('list');
      const { body: s } = await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
      await http().post(`/practice-sessions/${s.id}/answers`).set(auth(u.token)).send({ text: LONG }).expect(200);
      await http().post(`/practice-sessions/${s.id}/end`).set(auth(u.token)).expect(200);
      const res = await http().get('/practice-sessions').set(auth(u.token)).expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0]).toMatchObject({ id: s.id, status: 'COMPLETED', trackName: expect.any(String), averageScore: expect.any(Number) });
    });
  });

  describe('quyền và xóa dữ liệu', () => {
    it('người A đọc, gửi, kết thúc, xóa buổi của người B: 404', async () => {
      const a = await consentedUser('a');
      const b = await consentedUser('b');
      const { body: s } = await http().post('/practice-sessions').set(auth(b.token)).send(body()).expect(201);
      await http().get(`/practice-sessions/${s.id}`).set(auth(a.token)).expect(404);
      await http().post(`/practice-sessions/${s.id}/answers`).set(auth(a.token)).send({ text: 'x' }).expect(404);
      await http().post(`/practice-sessions/${s.id}/end`).set(auth(a.token)).expect(404);
      await http().get(`/practice-sessions/${s.id}/feedback`).set(auth(a.token)).expect(404);
      await http().delete(`/practice-sessions/${s.id}`).set(auth(a.token)).expect(404);
      await http().get(`/practice-sessions/${s.id}`).set(auth(b.token)).expect(200);
    });

    it('xóa một buổi: mất buổi và các lượt; chi phí AI còn nhưng bỏ liên kết', async () => {
      const u = await consentedUser('del');
      const { body: s } = await http().post('/practice-sessions').set(auth(u.token)).send(body()).expect(201);
      await http().delete(`/practice-sessions/${s.id}`).set(auth(u.token)).expect(204);
      await http().get(`/practice-sessions/${s.id}`).set(auth(u.token)).expect(404);
      expect(await prisma.practiceTurn.count({ where: { sessionId: s.id } })).toBe(0);
      expect(await prisma.aiUsage.count({ where: { userId: u.id } })).toBe(1);
      expect(await prisma.aiUsage.count({ where: { sessionId: s.id } })).toBe(0);
    });

    it('xóa toàn bộ dữ liệu luyện tập: chỉ của mình', async () => {
      const me = await consentedUser('wipe');
      const other = await consentedUser('keep');
      await http().post('/practice-sessions').set(auth(me.token)).send(body()).expect(201);
      await http().post('/practice-sessions').set(auth(me.token)).send(body()).expect(201);
      const { body: kept } = await http().post('/practice-sessions').set(auth(other.token)).send(body()).expect(201);
      await http().delete('/me/practice-data').set(auth(me.token)).expect(204);
      expect(await prisma.practiceSession.count({ where: { userId: me.id } })).toBe(0);
      await http().get(`/practice-sessions/${kept.id}`).set(auth(other.token)).expect(200);
    });
  });

  // Chạm trần nằm trong cấu hình của một app riêng (trần 0: spent >= 0 luôn đúng), không thêm chi phí giả vào DB:
  // file e2e khác chạy song song trên cùng DB, một dòng chi phí lớn làm chúng nhận 503 (CI 2026-12-15).
  describe('trần ngân sách tháng', () => {
    it('chạm trần: tạo buổi trả 503 và không gọi AI', async () => {
      const u = await consentedUser('budget');
      const mod = await Test.createTestingModule({ imports: [AppModule] })
        .overrideProvider(AI_CONFIG)
        .useValue({ ...aiConfigFromEnv(process.env), monthlyBudgetUsd: 0 })
        .compile();
      const capped = mod.createNestApplication<INestApplication<App>>();
      configureApp(capped);
      await capped.init();
      try {
        await request(capped.getHttpServer()).post('/practice-sessions').set(auth(u.token)).send(body()).expect(503);
        expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(0);
        expect(await prisma.aiUsage.count({ where: { userId: u.id } })).toBe(0);
      } finally {
        await capped.close();
      }
    });
  });
});
