import { BadGatewayException, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { MockInstance } from 'vitest';
import { App } from 'supertest/types.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/gop-y-cv (FR-40): AI giả, góp ý chỉ trích câu có thật trong CV, hạn mức riêng theo ngày. */
describe('Góp ý CV (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let ai: AiService;
  let overBudget: MockInstance<() => Promise<boolean>>;
  const stamp = Date.now();
  const transport = { send: async (_m: MailMessage) => undefined };
  const TEXT = [
    'Trần Thị Lan - Backend Developer',
    'Tham gia phát triển hệ thống thanh toán nội bộ bằng Go và PostgreSQL.',
    'Tối ưu truy vấn cơ sở dữ liệu giúp hệ thống nhanh hơn.',
    'Xây dựng RESTful API cho ứng dụng quản lý kho bằng Node.js và PosgreSQL.',
  ].join('\n');

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue(transport)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    ai = mod.get(AiService);
    // practice.e2e tạm đẩy chi phí tháng quá trần khi chạy song song; trần đã có test riêng (và một test dưới tự giả lập).
    overBudget = vi.spyOn(ai, 'isOverBudget').mockResolvedValue(false);
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: `gopy-e2e-${stamp}` } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function newUser(tag: string, proUntil: Date | null = null) {
    const res = await http()
      .post('/auth/register')
      .send({ email: `gopy-e2e-${stamp}-${tag}@test.vn`, name: 'Người thử', password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date(), resumeConsentAt: new Date(), proUntil } });
    const resume = await prisma.resume.create({
      data: { userId: id, title: 'CV thử', text: TEXT, extracted: { summary: '', experience: [], projects: [], skills: [], education: [] } },
    });
    return { id, token: res.body.accessToken as string, resumeId: resume.id };
  }

  const reviewsOf = (u: { token: string; resumeId: string }) => http().get(`/resumes/${u.resumeId}/reviews`).set(auth(u.token));

  it('góp ý không JD: câu trích có thật trong CV, không có JD_MISMATCH; lưu lại và đếm lượt', async () => {
    const u = await newUser('khongjd');
    const res = await http().post(`/resumes/${u.resumeId}/reviews`).set(auth(u.token)).send({}).expect(201);
    expect(res.body).toEqual({
      id: expect.any(String),
      jdText: null,
      createdAt: expect.any(String),
      summary: expect.any(String),
      items: expect.any(Array),
      scores: { overall: expect.any(Number), criteria: expect.any(Array) },
      jobMatch: null,
    });
    expect(res.body.items.length).toBeGreaterThanOrEqual(2);
    for (const i of res.body.items as { category: string; quote: string }[]) {
      expect(TEXT).toContain(i.quote);
      expect(i.category).not.toBe('JD_MISMATCH');
    }
    expect(JSON.stringify(res.body)).not.toMatch(/\/100|ats/i);

    const list = await reviewsOf(u).expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].id).toBe(res.body.id);
    expect(list.body.quota).toEqual({ limit: 2, usedToday: 1, remaining: 1 });
    expect(await prisma.aiUsage.count({ where: { userId: u.id, purpose: 'CV_REVIEW' } })).toBe(1);
  });

  it('có JD: có mục JD_MISMATCH, lưu JD; mới nhất đứng trước', async () => {
    const u = await newUser('cojd');
    await http().post(`/resumes/${u.resumeId}/reviews`).set(auth(u.token)).send({}).expect(201);
    const res = await http()
      .post(`/resumes/${u.resumeId}/reviews`)
      .set(auth(u.token))
      .send({ jdText: '  Cần Docker, Redis.  ' })
      .expect(201);
    expect(res.body.jdText).toBe('Cần Docker, Redis.');
    expect(res.body.items.some((i: { category: string }) => i.category === 'JD_MISMATCH')).toBe(true);
    const list = await reviewsOf(u).expect(200);
    expect(list.body.items.map((r: { id: string }) => r.id)[0]).toBe(res.body.id);
  });

  it('gói miễn phí: lần thứ 3 trong ngày → 429; Pro: hạn mức 10', async () => {
    const free = await newUser('mienphi');
    for (let i = 0; i < 2; i++) await http().post(`/resumes/${free.resumeId}/reviews`).set(auth(free.token)).send({}).expect(201);
    const over = await http().post(`/resumes/${free.resumeId}/reviews`).set(auth(free.token)).send({}).expect(429);
    expect(over.body.message).toMatch(/hết 2 lượt góp ý CV hôm nay/);
    expect((await reviewsOf(free).expect(200)).body.quota).toEqual({ limit: 2, usedToday: 2, remaining: 0 });

    const pro = await newUser('pro', new Date(Date.now() + 5 * 24 * 3600 * 1000));
    for (let i = 0; i < 3; i++) await http().post(`/resumes/${pro.resumeId}/reviews`).set(auth(pro.token)).send({}).expect(201);
    expect((await reviewsOf(pro).expect(200)).body.quota).toEqual({ limit: 10, usedToday: 3, remaining: 7 });
  });

  it('CV người khác hoặc không tồn tại → 404; JD quá 5.000 ký tự → 400; id sai dạng → 400', async () => {
    const a = await newUser('chu');
    const b = await newUser('khac');
    await http().post(`/resumes/${a.resumeId}/reviews`).set(auth(b.token)).send({}).expect(404);
    await http().get(`/resumes/${a.resumeId}/reviews`).set(auth(b.token)).expect(404);
    await http().post(`/resumes/00000000-0000-4000-8000-000000000000/reviews`).set(auth(a.token)).send({}).expect(404);
    await http().post(`/resumes/${a.resumeId}/reviews`).set(auth(a.token)).send({ jdText: 'x'.repeat(5001) }).expect(400);
    await http().post('/resumes/abc/reviews').set(auth(a.token)).send({}).expect(400);
    expect((await reviewsOf(b).expect(200)).body.quota.usedToday).toBe(0);
  });

  it('AI lỗi → 502 và không mất lượt; chạm trần → 503 và không mất lượt', async () => {
    const u = await newUser('loi');
    vi.spyOn(ai, 'reviewResume').mockRejectedValueOnce(new BadGatewayException('AI đang bận hoặc phản hồi quá lâu. Bạn thử lại nhé.'));
    await http().post(`/resumes/${u.resumeId}/reviews`).set(auth(u.token)).send({}).expect(502);
    overBudget.mockResolvedValueOnce(true);
    await http().post(`/resumes/${u.resumeId}/reviews`).set(auth(u.token)).send({}).expect(503);
    const list = await reviewsOf(u).expect(200);
    expect(list.body.items).toHaveLength(0);
    expect(list.body.quota.usedToday).toBe(0);
  });

  it('xóa CV xóa góp ý của CV đó; xóa tài khoản xóa bộ đếm lượt', async () => {
    const u = await newUser('xoa');
    await http().post(`/resumes/${u.resumeId}/reviews`).set(auth(u.token)).send({}).expect(201);
    await http().delete(`/resumes/${u.resumeId}`).set(auth(u.token)).expect(204);
    expect(await prisma.resumeReview.count({ where: { resumeId: u.resumeId } })).toBe(0);
    expect(await prisma.resumeAiDailyUsage.count({ where: { userId: u.id } })).toBe(1);

    await http().delete('/me').set(auth(u.token)).send({ password: 'Matkhau@123' }).expect(204);
    expect(await prisma.resumeAiDailyUsage.count({ where: { userId: u.id } })).toBe(0);
  });
});
