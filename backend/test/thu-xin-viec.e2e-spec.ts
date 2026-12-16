import { BadGatewayException, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiProvider, type AiRequest } from '../src/ai/ai.provider.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/thu-xin-viec (FR-41): AI giả viết nháp thư; không lưu thư; hạn mức chung với góp ý CV (FR-40). */
describe('Thư xin việc (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  let ai: AiService;
  let provider: AiProvider;
  const stamp = Date.now();
  const prefix = `thu-e2e-${stamp}`;
  // Dòng đầu của chữ CV thô (họ tên) không có trong phần đã tách: không được gửi tới AI.
  const TEXT = ['Trần Thị Lan - Backend Developer', 'Xây dựng API đặt hàng bằng NestJS và PostgreSQL.'].join('\n');
  const EXTRACTED = {
    summary: 'Backend fresher, 1 năm Node.js.',
    experience: ['Thực tập Backend 6 tháng tại ABC'],
    projects: ['API đặt hàng bằng NestJS và PostgreSQL'],
    skills: ['NestJS', 'PostgreSQL'],
    education: ['ĐH Bách khoa'],
  };
  const JD = 'FinPay tuyển Backend Developer: NestJS, PostgreSQL, Kafka.';
  const body = (over: Record<string, unknown> = {}) => ({ jdText: JD, language: 'vi', tone: 'FORMAL', length: 'MEDIUM', ...over });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async (_m: MailMessage) => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);
    ai = mod.get(AiService);
    provider = mod.get(AiProvider);
    // practice.e2e tạm đẩy chi phí tháng quá trần khi chạy song song; trần đã có test riêng.
    vi.spyOn(ai, 'isOverBudget').mockResolvedValue(false);
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function newUser(tag: string, opts: { confirmed?: boolean; role?: 'ADMIN' | 'JOB_SEEKER' } = {}) {
    const u = await prisma.user.create({
      data: {
        email: `${prefix}-${tag}@test.vn`,
        name: 'Người thử',
        passwordHash: 'x',
        role: opts.role ?? 'JOB_SEEKER',
        emailVerifiedAt: new Date(),
        resumeConsentAt: new Date(),
      },
    });
    const resume = await prisma.resume.create({
      data: { userId: u.id, title: 'CV thử', text: TEXT, extracted: EXTRACTED, confirmedAt: opts.confirmed === false ? null : new Date() },
    });
    return { id: u.id, token: await jwt.signAsync({ sub: u.id, email: u.email }), resumeId: resume.id };
  }

  const write = (u: { token: string; resumeId: string }, b: object = body()) =>
    http().post(`/resumes/${u.resumeId}/cover-letter`).set(auth(u.token)).send(b);
  const quota = async (token: string) => (await http().get('/me/cv-ai-quota').set(auth(token)).expect(200)).body;

  it('tạo thư: 200 có letter và quota; gửi AI bản chép CV (không phải chữ thô) và JD; ghi ai_usage COVER_LETTER; không lưu thư', async () => {
    const u = await newUser('ok');
    expect(await quota(u.token)).toEqual({ limit: 2, usedToday: 0, remaining: 2 });
    const reviewsBefore = await prisma.resumeReview.count();
    const spy = vi.spyOn(provider, 'complete');
    const res = await write(u).expect(200);
    const req = spy.mock.calls[0][0] as AiRequest;
    spy.mockRestore();

    expect(typeof res.body.letter).toBe('string');
    expect(res.body.letter).toContain('[Họ và tên]');
    expect(res.body.quota).toEqual({ limit: 2, usedToday: 1, remaining: 1 });
    expect(Object.keys(res.body).sort()).toEqual(['letter', 'quota']);

    expect(req.purpose).toBe('COVER_LETTER');
    expect(req.user).toContain('- API đặt hàng bằng NestJS và PostgreSQL');
    expect(req.user).toContain(`<jd>\n${JD}\n</jd>`);
    expect(req.user).not.toContain('Trần Thị Lan');
    expect(req.system).toContain('Viết thư bằng tiếng Việt');

    const usage = await prisma.aiUsage.findMany({ where: { userId: u.id } });
    expect(usage.map((x) => x.purpose)).toEqual(['COVER_LETTER']);
    expect(await prisma.resumeReview.count()).toBe(reviewsBefore);
    expect(await quota(u.token)).toEqual({ limit: 2, usedToday: 1, remaining: 1 });
  });

  it('CV người khác 404; CV chưa lưu 409; dữ liệu sai 400 — đều không trừ lượt', async () => {
    const a = await newUser('chu');
    const b = await newUser('khac');
    const draft = await newUser('nhap', { confirmed: false });
    await write({ token: b.token, resumeId: a.resumeId }).expect(404);
    await write({ token: a.token, resumeId: '00000000-0000-4000-8000-000000000000' }).expect(404);
    const r409 = await write(draft).expect(409);
    expect(r409.body.message).toMatch(/lưu CV/);
    for (const bad of [
      body({ jdText: undefined }),
      body({ jdText: '   ' }),
      body({ jdText: 'x'.repeat(5001) }),
      body({ language: 'fr' }),
      body({ tone: 'VUI' }),
      body({ length: 'XL' }),
      body({ khac: 1 }),
    ]) {
      await write(a, bad).expect(400);
    }
    await http().post('/resumes/abc/cover-letter').set(auth(a.token)).send(body()).expect(400);
    for (const u of [a, b, draft]) expect((await quota(u.token)).usedToday).toBe(0);
  });

  it('hạn mức chung với góp ý CV: 1 góp ý + 1 thư → thư thứ 2 bị 429; AI lỗi → 502 và không mất lượt', async () => {
    const u = await newUser('hanmuc');
    vi.spyOn(ai, 'writeCoverLetter').mockRejectedValueOnce(new BadGatewayException('AI đang bận hoặc phản hồi quá lâu. Bạn thử lại nhé.'));
    await write(u).expect(502);
    expect((await quota(u.token)).usedToday).toBe(0);

    await http().post(`/resumes/${u.resumeId}/reviews`).set(auth(u.token)).send({}).expect(201);
    await write(u).expect(200);
    const over = await write(u).expect(429);
    expect(over.body.message).toMatch(/hết 2 lượt AI cho CV hôm nay/);
    expect(await quota(u.token)).toEqual({ limit: 2, usedToday: 2, remaining: 0 });
    // FR-40 đọc cùng bộ đếm.
    const reviews = await http().get(`/resumes/${u.resumeId}/reviews`).set(auth(u.token)).expect(200);
    expect(reviews.body.quota).toEqual({ limit: 2, usedToday: 2, remaining: 0 });
  });

  it('quyền: ADMIN 403; không token 401', async () => {
    const admin = await newUser('admin', { role: 'ADMIN' });
    await write(admin).expect(403);
    await http().get('/me/cv-ai-quota').set(auth(admin.token)).expect(403);
    await http().post(`/resumes/${admin.resumeId}/cover-letter`).send(body()).expect(401);
    await http().get('/me/cv-ai-quota').expect(401);
  });
});
