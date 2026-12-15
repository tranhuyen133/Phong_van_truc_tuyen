import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// FR-05: hết trần tháng thì không trừ lượt. (Trả lượt khi câu đầu lỗi: FR-07, xem fr07-stream.e2e-spec, /opening lỗi.)
// AiService được thay bằng bản giả để điều khiển lỗi; cần Postgres đã migrate + seed.
describe('Hạn mức ngày: trả lượt và trần tháng (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const password = 'Matkhau@123';
  const ai = { assertEnabled: vi.fn(), isOverBudget: vi.fn(), streamTurn: vi.fn() };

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
    ai.streamTurn.mockReset();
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

  it('hết trần tháng: 503 và không trừ lượt, không gọi AI', async () => {
    ai.isOverBudget.mockResolvedValue(true);
    const u = await readyUser('het-tran');

    await http().post('/practice-sessions').set(auth(u.token)).send(body(u.trackId)).expect(503);

    expect(ai.streamTurn).not.toHaveBeenCalled();
    expect(await usage(u.id)).toEqual([]);
  });
});
