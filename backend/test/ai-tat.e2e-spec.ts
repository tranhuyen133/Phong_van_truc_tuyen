import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { aiConfigFromEnv } from '../src/ai/ai-config.js';
import { AiProvider } from '../src/ai/ai.provider.js';
import { AI_CONFIG } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * R3 (specs/chuan-bi-ra-mat): AI_ENABLED=false. Mọi chỗ có thể gọi AI trả 503 `AI_DISABLED` trước khi gọi nhà cung cấp:
 * không ghi ai_usage, không trừ lượt ngày; /end giữ buổi IN_PROGRESS. Phần không cần AI vẫn chạy.
 */
describe('AI_ENABLED=false (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let complete: ReturnType<typeof vi.spyOn>;
  let stream: ReturnType<typeof vi.spyOn>;
  const stamp = Date.now();
  const MESSAGE = 'Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé.';
  let seeker: { id: string; token: string };
  let admin: { id: string; token: string };
  let trackId: string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AI_CONFIG)
      .useValue({ ...aiConfigFromEnv(process.env), enabled: false })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async () => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    const provider = mod.get(AiProvider);
    complete = vi.spyOn(provider, 'complete');
    stream = vi.spyOn(provider, 'streamTurn');
    const jwt = mod.get(JwtService);
    const now = new Date();
    const u = await prisma.user.create({
      data: {
        email: `ai-tat-e2e-${stamp}@test.vn`,
        name: 'Người thử AI tắt',
        passwordHash: 'x',
        emailVerifiedAt: now,
        ageConfirmedAt: now,
        dataConsentAt: now,
      },
    });
    const a = await prisma.user.create({
      data: { email: `ai-tat-e2e-admin-${stamp}@test.vn`, name: 'Quản trị', passwordHash: 'x', role: 'ADMIN' },
    });
    seeker = { id: u.id, token: await jwt.signAsync({ sub: u.id, email: u.email }) };
    admin = { id: a.id, token: await jwt.signAsync({ sub: a.id, email: a.email }) };
    trackId = (await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } })).id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'ai-tat-e2e-' } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  /** Buổi tạo thẳng trong DB (tạo qua API thì bị chặn): `turns` theo thứ tự seq. */
  async function sessionWith(turns: { speaker: 'AI' | 'USER'; kind: 'QUESTION' | 'ANSWER' }[]) {
    return prisma.practiceSession.create({
      data: {
        userId: seeker.id,
        trackId,
        level: 'fresher',
        language: 'vi',
        mainQuestionCount: 3,
        turns: { create: turns.map((t, i) => ({ seq: i + 1, questionIndex: 1, text: `lượt ${i + 1}`, ...t })) },
      },
    });
  }

  function expectDisabled(res: request.Response) {
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ code: 'AI_DISABLED', message: MESSAGE });
  }

  async function expectNoAiCall() {
    expect(complete).not.toHaveBeenCalled();
    expect(stream).not.toHaveBeenCalled();
    expect(await prisma.aiUsage.count({ where: { userId: seeker.id } })).toBe(0);
  }

  it('tạo buổi: 503 AI_DISABLED, không trừ lượt ngày, không có buổi mới', async () => {
    const before = await prisma.practiceSession.count({ where: { userId: seeker.id } });
    const res = await http()
      .post('/practice-sessions')
      .set(auth(seeker.token))
      .send({ trackId, level: 'fresher', language: 'vi', mainQuestionCount: 3 });
    expectDisabled(res);
    expect(await prisma.practiceDailyUsage.findMany({ where: { userId: seeker.id } })).toEqual([]);
    expect(await prisma.practiceSession.count({ where: { userId: seeker.id } })).toBe(before);
    await expectNoAiCall();
  });

  it('/opening của buổi 0 lượt: 503 AI_DISABLED (JSON, trước stream), buổi vẫn còn', async () => {
    const s = await sessionWith([]);
    expectDisabled(await http().post(`/practice-sessions/${s.id}/opening`).set(auth(seeker.token)));
    expect(await prisma.practiceSession.findUnique({ where: { id: s.id } })).not.toBeNull();
    await expectNoAiCall();
  });

  it('trả lời (SSE): 503 AI_DISABLED trước stream, câu trả lời không được lưu', async () => {
    const s = await sessionWith([{ speaker: 'AI', kind: 'QUESTION' }]);
    const res = await http()
      .post(`/practice-sessions/${s.id}/answers`)
      .set(auth(seeker.token))
      .set('Accept', 'text/event-stream')
      .send({ text: 'Câu trả lời khi AI tắt' });
    expectDisabled(res);
    expect(await prisma.practiceTurn.count({ where: { sessionId: s.id } })).toBe(1);
    await expectNoAiCall();
  });

  it('/end có câu trả lời: 503 AI_DISABLED, buổi giữ IN_PROGRESS để chấm lại khi bật', async () => {
    const s = await sessionWith([
      { speaker: 'AI', kind: 'QUESTION' },
      { speaker: 'USER', kind: 'ANSWER' },
    ]);
    expectDisabled(await http().post(`/practice-sessions/${s.id}/end`).set(auth(seeker.token)));
    const after = await prisma.practiceSession.findUniqueOrThrow({ where: { id: s.id }, include: { feedback: true } });
    expect(after.status).toBe('IN_PROGRESS');
    expect(after.feedback).toBeNull();
    await expectNoAiCall();
  });

  it('phần không cần AI vẫn chạy: lịch sử, chi tiết buổi, tiến bộ, tài khoản, hạn mức', async () => {
    const s = await sessionWith([{ speaker: 'AI', kind: 'QUESTION' }]);
    await http().get('/practice-sessions').set(auth(seeker.token)).expect(200);
    await http().get(`/practice-sessions/${s.id}`).set(auth(seeker.token)).expect(200);
    await http().get(`/progress?trackId=${trackId}`).set(auth(seeker.token)).expect(200);
    await http().get('/auth/me').set(auth(seeker.token)).expect(200);
    await http().get('/me/practice-quota').set(auth(seeker.token)).expect(200);
    await http().delete(`/practice-sessions/${s.id}`).set(auth(seeker.token)).expect(204);
  });

  it('trang quản trị báo aiEnabled: false', async () => {
    const res = await http().get('/admin/usage').set(auth(admin.token)).expect(200);
    expect(res.body.aiEnabled).toBe(false);
  });
});
