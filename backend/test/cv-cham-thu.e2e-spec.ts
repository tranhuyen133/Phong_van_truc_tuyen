import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiProvider, type AiRequest } from '../src/ai/ai.provider.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/cv-day-du, giai đoạn 2: điểm 1–4, so khớp JD, viết lại một đoạn thư. AI giả. */
describe('CV đầy đủ GĐ 2 (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  let provider: AiProvider;
  const prefix = `cvgd2-${randomUUID().slice(0, 8)}`;
  const TEXT = [
    'Trần Thị Lan - Backend Developer',
    'Tham gia phát triển hệ thống thanh toán nội bộ bằng golang, 06/2024 – 12/2024.',
    'Tối ưu truy vấn PostgreSQL giúp hệ thống nhanh hơn.',
  ].join('\n');
  const EXTRACTED = {
    fullName: 'Trần Thị Lan',
    summary: '',
    experience: ['Thực tập Backend 6 tháng tại ABC'],
    projects: [],
    skills: ['Golang', 'PostgreSQL', 'docker'],
    education: ['ĐH Bách khoa'],
  };
  const CONTACT = { email: 'lan@vidu.test', phone: '0900 000 001', location: '', link: '' };
  const JD = 'FinPay cần Go, PostgreSQL, Docker, Redis.';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
    provider = mod.get(AiProvider);
    vi.spyOn(mod.get(AiService), 'isOverBudget').mockResolvedValue(false);
  });

  afterEach(() => vi.spyOn(provider, 'complete').mockRestore());

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  async function newUser(opts: { confirmed?: boolean } = {}) {
    const u = await prisma.user.create({
      data: { email: `${prefix}-${randomUUID().slice(0, 8)}@test.vn`, name: 'Lan Trần', passwordHash: 'x', emailVerifiedAt: new Date(), resumeConsentAt: new Date() },
    });
    const cv = await prisma.resume.create({
      data: { userId: u.id, title: 'CV Lan', text: TEXT, extracted: EXTRACTED, contact: CONTACT, confirmedAt: opts.confirmed === false ? null : new Date() },
    });
    const job = await prisma.savedJob.create({ data: { userId: u.id, title: 'Backend', jdText: JD } });
    return { id: u.id, token: await jwt.signAsync({ sub: u.id, email: u.email }), cv: cv.id, job: job.id };
  }
  type U = Awaited<ReturnType<typeof newUser>>;
  const review = (u: U, body: object = {}) => http().post(`/resumes/${u.cv}/reviews`).set(auth(u.token)).send(body);
  const used = async (u: U) => (await http().get('/me/cv-ai-quota').set(auth(u.token)).expect(200)).body.usedToday;

  describe('Chấm CV', () => {
    it('đủ 5 tiêu chí 1–4 có lý do và điểm tổng; một lần gọi AI, một lượt; điểm hiện ở danh sách CV', async () => {
      const u = await newUser();
      const spy = vi.spyOn(provider, 'complete');
      const res = await review(u).expect(201);
      expect(spy).toHaveBeenCalledTimes(1);
      const { overall, criteria } = res.body.scores;
      expect(criteria.map((c: { key: string }) => c.key)).toEqual(['STRUCTURE', 'EXPERIENCE', 'SKILLS', 'SPELLING', 'MACHINE']);
      for (const c of criteria) {
        expect([1, 2, 3, 4]).toContain(c.score);
        expect(c.reason.length).toBeGreaterThan(0);
      }
      expect(overall).toBeGreaterThanOrEqual(1);
      expect(overall).toBeLessThanOrEqual(4);
      expect(res.body.jobMatch).toBeNull();
      expect(await used(u)).toBe(1);

      const list = await http().get('/resumes').set(auth(u.token)).expect(200);
      expect(list.body[0].latestScore).toBe(overall);
      expect(list.body[0]).not.toHaveProperty('reviews');
      const again = await http().get(`/resumes/${u.cv}/reviews`).set(auth(u.token)).expect(200);
      expect(again.body.items[0]).toEqual(res.body);
    });

    it('so khớp JD đã lưu: có trong CV thì không báo thiếu; thiếu thì nêu tên', async () => {
      const u = await newUser();
      const res = await review(u, { savedJobId: u.job }).expect(201);
      expect(res.body.jdText).toBe(JD);
      expect(res.body.jobMatch.matched).toEqual(expect.arrayContaining(['Go', 'PostgreSQL', 'Docker']));
      expect(res.body.jobMatch.missing).toEqual(['Redis']);
    });

    it('JD của người khác → 404, id sai dạng → 400; không mất lượt', async () => {
      const [a, b] = [await newUser(), await newUser()];
      await review(a, { savedJobId: b.job }).expect(404);
      await review(a, { savedJobId: 'abc' }).expect(400);
      expect(await used(a)).toBe(0);
    });

    it('AI trả điểm ngoài 1–4: thử lại một lần rồi 502, không mất lượt', async () => {
      const u = await newUser();
      const real = provider.complete.bind(provider);
      const spy = vi.spyOn(provider, 'complete').mockImplementation(async (req: AiRequest) => {
        const r = await real(req);
        const json = r.json as { scores: { score: number }[] };
        return { ...r, json: { ...json, scores: json.scores.map((s) => ({ ...s, score: 5 })) } };
      });
      await review(u).expect(502);
      expect(spy).toHaveBeenCalledTimes(2);
      expect(await used(u)).toBe(0);
      expect(await prisma.resumeReview.count({ where: { userId: u.id } })).toBe(0);
    });

    it('lần góp ý cũ (chưa có điểm) vẫn mở được: scores, jobMatch null; danh sách CV chưa có điểm', async () => {
      const u = await newUser();
      await prisma.resumeReview.create({ data: { resumeId: u.cv, userId: u.id, result: { summary: 'Cũ.', items: [] } } });
      const res = await http().get(`/resumes/${u.cv}/reviews`).set(auth(u.token)).expect(200);
      expect(res.body.items[0]).toMatchObject({ summary: 'Cũ.', scores: null, jobMatch: null });
      expect((await http().get('/resumes').set(auth(u.token)).expect(200)).body[0].latestScore).toBeNull();
    });
  });

  describe('Viết lại một đoạn thư', () => {
    const PARA = 'Tôi là Trần Thị Lan, từng thực tập tại ABC. Liên hệ: lan@vidu.test, 0900 000 001.';
    const body = (over: object = {}) => ({ paragraph: PARA, jdText: JD, language: 'vi', tone: 'FORMAL', ...over });
    const rewrite = (u: U, over: object = {}) => http().post(`/resumes/${u.cv}/cover-letter/paragraph`).set(auth(u.token)).send(body(over));

    it('trả đúng một đoạn, còn họ tên và liên hệ; AI không nhận họ tên, email, số điện thoại; đếm lượt riêng', async () => {
      const u = await newUser();
      const spy = vi.spyOn(provider, 'complete');
      const res = await rewrite(u).expect(200);
      const sent = spy.mock.calls[0][0];
      expect(sent.purpose).toBe('CV_REWRITE');
      expect(sent.system + sent.user).not.toMatch(/Trần Thị Lan|Lan Trần|lan@vidu|0900/);
      expect(sent.user).toContain('từng thực tập tại ABC');
      expect(Object.keys(res.body).sort()).toEqual(['paragraph', 'quota']);
      expect(res.body.paragraph).not.toBe(PARA);
      expect(res.body.paragraph).not.toMatch(/\n\s*\n/);
      for (const s of ['Trần Thị Lan', 'lan@vidu.test', '0900 000 001']) expect(res.body.paragraph).toContain(s);
      expect(res.body.quota).toEqual({ limit: 10, usedToday: 1, remaining: 9 });
      expect(await used(u)).toBe(0);
      expect(await prisma.aiUsage.count({ where: { userId: u.id, purpose: 'CV_REWRITE' } })).toBe(1);
    });

    it('CV người khác 404; CV chưa lưu 409; dữ liệu sai 400; không mất lượt', async () => {
      const [a, b, draft] = [await newUser(), await newUser(), await newUser({ confirmed: false })];
      await rewrite({ ...a, cv: b.cv }).expect(404);
      await rewrite(draft).expect(409);
      for (const bad of [{ paragraph: ' ' }, { paragraph: 'x'.repeat(2001) }, { jdText: '' }, { tone: 'VUI' }, { language: 'fr' }]) {
        await rewrite(a, bad).expect(400);
      }
      expect(await prisma.resumeAiDailyUsage.count({ where: { userId: { in: [a.id, draft.id] } } })).toBe(0);
    });

    it('AI lỗi → 502, trả lượt; hết 10 lượt → 429 nhưng vẫn chấm CV được', async () => {
      const u = await newUser();
      vi.spyOn(provider, 'complete').mockRejectedValueOnce(new Error('mất mạng'));
      await rewrite(u).expect(502);
      const row = () => prisma.resumeAiDailyUsage.findFirstOrThrow({ where: { userId: u.id } });
      expect((await row()).rewriteCount).toBe(0);
      await prisma.resumeAiDailyUsage.updateMany({ where: { userId: u.id }, data: { rewriteCount: 10 } });
      const over = await rewrite(u).expect(429);
      expect(over.body.message).toMatch(/hết 10 lượt viết lại/);
      await review(u).expect(201);
      expect(await row()).toMatchObject({ count: 1, rewriteCount: 10 });
    });
  });
});
