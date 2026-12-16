import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { vnDay } from '../src/common/vn-time.js';
import { MAIL_TRANSPORT } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** specs/bao-cao-quan-tri (FR-47): báo cáo theo khoảng ngày giờ VN; chỉ số tổng, không có thông tin cá nhân. */
describe('Báo cáo quản trị theo khoảng ngày (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const prefix = `baocao-e2e-${stamp}`;
  let adminToken: string;
  let seekerToken: string;
  const ids: string[] = [];

  /** Ngày giờ VN cách hôm nay `n` ngày, 'YYYY-MM-DD'. */
  const daysAgo = (n: number) => vnDay(new Date(Date.now() - n * 86_400_000));
  /** Thời điểm `hh:mm` giờ VN của ngày `day`. */
  const at = (day: string, hhmm: string) => new Date(`${day}T${hhmm}:00+07:00`);
  // Khoảng 4 ngày: ngoài cửa sổ quét buổi bỏ dở (30 ngày), trong hạn giữ dữ liệu (180 ngày).
  const D = [daysAgo(45), daysAgo(44), daysAgo(43), daysAgo(42)];
  const before = daysAgo(46);
  const after = daysAgo(41);

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async () => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    const jwt = mod.get(JwtService);

    // DB test có thể còn dữ liệu của lần chạy trước rơi vào khoảng này: dọn để số liệu chính xác.
    const window = { gte: at(before, '00:00'), lt: at(after, '23:59') };
    await prisma.practiceSession.deleteMany({ where: { startedAt: window } });
    await prisma.aiUsage.deleteMany({ where: { createdAt: window } });

    const admin = await prisma.user.create({ data: { email: `${prefix}-admin@test.vn`, name: 'Quản trị', passwordHash: 'x', role: 'ADMIN' } });
    const a = await prisma.user.create({ data: { email: `${prefix}-a@test.vn`, name: 'Người A bí mật', passwordHash: 'x' } });
    const b = await prisma.user.create({ data: { email: `${prefix}-b@test.vn`, name: 'Người B bí mật', passwordHash: 'x' } });
    ids.push(admin.id, a.id, b.id);
    adminToken = await jwt.signAsync({ sub: admin.id, email: admin.email });
    seekerToken = await jwt.signAsync({ sub: a.id, email: a.email });

    const trackId = (await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } })).id;
    const session = (userId: string, startedAt: Date, status: 'COMPLETED' | 'ABANDONED') =>
      prisma.practiceSession.create({
        data: { userId, trackId, level: 'fresher', language: 'vi', mainQuestionCount: 3, status, startedAt, endedAt: startedAt },
      });
    await session(a.id, at(before, '23:59'), 'COMPLETED'); // trước khoảng
    await session(a.id, at(D[0], '23:30'), 'COMPLETED'); // 23:30 giờ VN: vẫn ngày D0
    await session(a.id, at(D[1], '00:30'), 'ABANDONED'); // 00:30 giờ VN: sang ngày D1
    await session(b.id, at(D[1], '10:00'), 'COMPLETED');
    await session(b.id, at(D[3], '09:00'), 'COMPLETED');
    await session(b.id, at(after, '00:00'), 'COMPLETED'); // sau khoảng

    const usage = (userId: string | null, micros: number, when: Date) => ({
      userId,
      purpose: 'TURN' as const,
      model: 'fake',
      inputTokens: 10,
      outputTokens: 10,
      costUsdMicros: BigInt(micros),
      createdAt: when,
    });
    await prisma.aiUsage.createMany({
      data: [
        usage(a.id, 1_500_000, at(D[0], '23:00')),
        usage(null, 250_000, at(D[1], '00:10')), // tài khoản đã xóa: chi phí vẫn tính
        usage(b.id, 30_000, at(D[3], '17:00')),
        usage(b.id, 9_000_000, at(after, '00:05')), // sau khoảng
      ],
    });
  });

  afterAll(async () => {
    await prisma.aiUsage.deleteMany({ where: { createdAt: { gte: at(before, '00:00'), lt: at(after, '23:59') } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const report = (q: { from?: string; to?: string }, token = adminToken) =>
    http().get('/admin/report').query(q).set({ Authorization: `Bearer ${token}` });

  it('đúng số theo ngày giờ VN; ngày trống là 0; người hoạt động không trùng', async () => {
    const res = await report({ from: D[0], to: D[3] }).expect(200);
    expect(res.body).toEqual({
      from: D[0],
      to: D[3],
      totals: { sessions: 4, completed: 3, completionRate: 75, aiCostUsd: 1.78, activeUsers: 2 },
      days: [
        { day: D[0], sessions: 1, completed: 1, aiCostUsd: 1.5, activeUsers: 1 },
        { day: D[1], sessions: 2, completed: 1, aiCostUsd: 0.25, activeUsers: 2 },
        { day: D[2], sessions: 0, completed: 0, aiCostUsd: 0, activeUsers: 0 },
        { day: D[3], sessions: 1, completed: 1, aiCostUsd: 0.03, activeUsers: 1 },
      ],
    });
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/@test\.vn|bí mật/);
    for (const id of ids) expect(raw).not.toContain(id);
  });

  it('một ngày; khoảng không có buổi thì tỷ lệ 0', async () => {
    const one = await report({ from: D[2], to: D[2] }).expect(200);
    expect(one.body.totals).toEqual({ sessions: 0, completed: 0, completionRate: 0, aiCostUsd: 0, activeUsers: 0 });
    expect(one.body.days).toHaveLength(1);
  });

  it('khoảng sai → 400; đúng 366 ngày → 200', async () => {
    const today = vnDay();
    const tomorrow = vnDay(new Date(Date.now() + 86_400_000));
    for (const q of [
      {},
      { from: D[0] },
      { to: D[0] },
      { from: '2026-1-01', to: D[0] },
      { from: '2026-02-30', to: '2026-03-01' },
      { from: D[3], to: D[0] },
      { from: D[0], to: tomorrow },
      { from: daysAgo(366), to: today },
    ]) {
      await report(q).expect(400);
    }
    const max = await report({ from: daysAgo(365), to: today }).expect(200);
    expect(max.body.days).toHaveLength(366);
    expect(max.body.days[365].day).toBe(today);
  });

  it('quyền: người tìm việc 403; không token 401', async () => {
    await report({ from: D[0], to: D[3] }, seekerToken).expect(403);
    await http().get('/admin/report').query({ from: D[0], to: D[3] }).expect(401);
  });
});
