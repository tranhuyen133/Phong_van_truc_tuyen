import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Gói trả phí T2: hạn mức ngày theo gói đang hiệu lực lúc tạo buổi. Tạo buổi không gọi AI (FR-07).
 * AiService giả "chưa chạm trần": file cảnh báo chi phí chạy song song có lúc đẩy chi phí tháng quá trần (tạo buổi → 503).
 */
describe('Gói trả phí: hạn mức ngày theo gói (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const DAY = 24 * 60 * 60 * 1000;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AiService)
      .useValue({ assertEnabled: () => undefined, isOverBudget: async () => false })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.plan.update({ where: { code: 'PRO_30' }, data: { dailyLimit: 10 } });
    await prisma.user.deleteMany({ where: { email: { startsWith: `goi-hanmuc-${stamp}` } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function user(tag: string, proUntil: Date | null) {
    const res = await http()
      .post('/auth/register')
      .send({ email: `goi-hanmuc-${stamp}-${tag}@test.vn`, name: 'Người mua', password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date(), dataConsentAt: new Date(), proUntil } });
    const track = await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } });
    return { token: res.body.accessToken as string, trackId: track.id };
  }

  const create = (u: { token: string; trackId: string }) =>
    http()
      .post('/practice-sessions')
      .set(auth(u.token))
      .send({ trackId: u.trackId, level: 'fresher', language: 'vi', mainQuestionCount: 3 });

  it('đang Pro: 10 buổi/ngày, buổi thứ 11 → 429 nêu đúng 10', async () => {
    const u = await user('pro', new Date(Date.now() + 10 * DAY));
    expect((await http().get('/me/practice-quota').set(auth(u.token)).expect(200)).body).toEqual({
      limit: 10,
      usedToday: 0,
      remaining: 10,
    });
    for (let i = 0; i < 10; i++) await create(u).expect(201);
    const het = await create(u).expect(429);
    expect(het.body.message).toContain('10 buổi');
  });

  it('Pro đã hết hạn: về gói miễn phí, 3 buổi/ngày', async () => {
    const u = await user('het-han', new Date(Date.now() - 1000));
    expect((await http().get('/me/practice-quota').set(auth(u.token)).expect(200)).body.limit).toBe(3);
    for (let i = 0; i < 3; i++) await create(u).expect(201);
    await create(u).expect(429);
  });

  it('lượt Pro là dữ liệu cấu hình: đổi daily_limit của PRO_30 thì hạn mức đổi theo', async () => {
    await prisma.plan.update({ where: { code: 'PRO_30' }, data: { dailyLimit: 12 } });
    const u = await user('cau-hinh', new Date(Date.now() + DAY));
    expect((await http().get('/me/practice-quota').set(auth(u.token)).expect(200)).body.limit).toBe(12);
  });
});
