import { BadGatewayException, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// FR-05: trả lượt khi lời gọi AI đầu tiên lỗi, và hết trần tháng thì không trừ lượt.
// AiService được thay bằng bản giả để điều khiển lỗi; cần Postgres đã migrate + seed.
describe('Hạn mức ngày: trả lượt và trần tháng (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const password = 'Matkhau@123';
  const ai = { isOverBudget: vi.fn(), nextTurn: vi.fn() };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AiService)
      .useValue(ai)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  afterEach(() => {
    vi.useRealTimers();
    ai.isOverBudget.mockReset();
    ai.nextTurn.mockReset();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'hanmuc-e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function readyUser(tag: string): Promise<{ token: string; id: string; trackId: string }> {
    const res = await http()
      .post('/auth/register')
      .send({ email: `hanmuc-e2e-${tag}-${stamp}@test.vn`, name: 'Người hạn mức', password, ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date(), dataConsentAt: new Date() } });
    const track = await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } });
    return { token: res.body.accessToken as string, id, trackId: track.id };
  }

  const body = (trackId: string) => ({ trackId, level: 'fresher', language: 'vi', mainQuestionCount: 3 });
  const usage = (userId: string) =>
    prisma.practiceDailyUsage.findMany({ where: { userId }, select: { day: true, count: true } });

  it('lời gọi AI đầu tiên lỗi: 502, không có buổi nào, không mất lượt', async () => {
    ai.isOverBudget.mockResolvedValue(false);
    ai.nextTurn.mockRejectedValue(new BadGatewayException('AI lỗi'));
    const u = await readyUser('loi-ai');

    await http().post('/practice-sessions').set(auth(u.token)).send(body(u.trackId)).expect(502);

    expect(await prisma.practiceSession.count({ where: { userId: u.id } })).toBe(0);
    const quota = await http().get('/me/practice-quota').set(auth(u.token)).expect(200);
    expect(quota.body).toEqual({ limit: 3, usedToday: 0, remaining: 3 });
  });

  it('tạo lúc 23:59:59 giờ Việt Nam, AI lỗi lúc 00:00:02: trả lượt cho ngày hôm trước, ngày mới không bị trừ', async () => {
    // Chỉ giả lập Date (không đụng timer) để supertest và Prisma chạy bình thường.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-20T16:59:59.000Z')); // 23:59:59 ngày 20/12 giờ Việt Nam
    const u = await readyUser('nua-dem');
    // Ngày mới đã có sẵn 1 lượt dùng (dòng có thật để thấy nếu bị trừ nhầm).
    await prisma.practiceDailyUsage.create({ data: { userId: u.id, day: new Date('2026-12-21T00:00:00.000Z'), count: 1 } });

    ai.isOverBudget.mockResolvedValue(false);
    ai.nextTurn.mockImplementation(async () => {
      vi.setSystemTime(new Date('2026-12-20T17:00:02.000Z')); // 00:00:02 ngày 21/12 giờ Việt Nam
      throw new BadGatewayException('AI lỗi');
    });

    await http().post('/practice-sessions').set(auth(u.token)).send(body(u.trackId)).expect(502);

    const rows = (await usage(u.id)).map((r) => ({ day: r.day.toISOString().slice(0, 10), count: r.count }));
    expect(rows.sort((a, b) => a.day.localeCompare(b.day))).toEqual([
      { day: '2026-12-20', count: 0 },
      { day: '2026-12-21', count: 1 },
    ]);
  });

  it('hết trần tháng: 503 và không trừ lượt, không gọi AI', async () => {
    ai.isOverBudget.mockResolvedValue(true);
    const u = await readyUser('het-tran');

    await http().post('/practice-sessions').set(auth(u.token)).send(body(u.trackId)).expect(503);

    expect(ai.nextTurn).not.toHaveBeenCalled();
    expect(await usage(u.id)).toEqual([]);
  });
});
