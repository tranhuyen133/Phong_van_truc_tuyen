import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAIL_TRANSPORT } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * FR-20 (specs/quan-tri-chi-phi): GET /admin/usage. Dữ liệu đặt ở tháng 2026-03 (quá khứ, trong 12 tháng) để không lẫn
 * chi phí của các file e2e khác (ghi vào tháng hiện tại hoặc năm 2098).
 */
describe('Quản trị: chi phí AI và số buổi (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwt: JwtService;
  const stamp = Date.now();
  const THANG = { gte: new Date('2026-03-01T00:00:00+07:00'), lt: new Date('2026-04-01T00:00:00+07:00') };
  let adminToken: string;
  let seekerToken: string;
  const emails = { admin: `quantri-e2e-admin-${stamp}@test.vn`, a: `quantri-e2e-a-${stamp}@test.vn`, b: `quantri-e2e-b-${stamp}@test.vn` };
  const ids: string[] = [];

  const usage = (userId: string | null, purpose: 'TURN' | 'FEEDBACK', micros: number, at: string) => ({
    userId,
    purpose,
    model: 'claude-haiku-5-5',
    inputTokens: 100,
    outputTokens: 10,
    costUsdMicros: BigInt(micros),
    createdAt: new Date(at),
  });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async () => undefined })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    jwt = mod.get(JwtService);

    await prisma.aiUsage.deleteMany({ where: { createdAt: THANG } });
    const admin = await prisma.user.create({ data: { email: emails.admin, name: 'Quản trị E2E', passwordHash: 'x', role: 'ADMIN' } });
    const a = await prisma.user.create({ data: { email: emails.a, name: 'Người A bí mật', passwordHash: 'x' } });
    const b = await prisma.user.create({ data: { email: emails.b, name: 'Người B bí mật', passwordHash: 'x' } });
    ids.push(admin.id, a.id, b.id);
    adminToken = await jwt.signAsync({ sub: admin.id, email: admin.email });
    seekerToken = await jwt.signAsync({ sub: a.id, email: a.email });

    await prisma.aiUsage.createMany({
      data: [
        usage(a.id, 'TURN', 1_250_000, '2026-03-05T10:00:00+07:00'),
        usage(b.id, 'TURN', 750_000, '2026-03-05T11:00:00+07:00'),
        // Dòng đã ẩn danh (tài khoản bị xóa) vẫn tính vào chi phí tháng.
        usage(null, 'FEEDBACK', 3_000_000, '2026-03-31T23:30:00+07:00'),
        // Ngoài tháng (00:10 ngày 1/4 giờ VN) không tính.
        usage(a.id, 'FEEDBACK', 9_000_000, '2026-04-01T00:10:00+07:00'),
      ],
    });
    await prisma.practiceDailyUsage.createMany({
      data: [
        { userId: a.id, day: new Date('2026-03-05'), count: 2 },
        { userId: b.id, day: new Date('2026-03-05'), count: 3 },
        { userId: a.id, day: new Date('2026-03-10'), count: 1 },
      ],
    });
  });

  afterAll(async () => {
    await prisma.aiUsage.deleteMany({ where: { createdAt: { gte: THANG.gte, lt: new Date('2026-04-02T00:00:00+07:00') } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  it('ADMIN: tổng chi phí, chia theo mục đích, số buổi theo ngày của tháng 2026-03', async () => {
    const res = await http().get('/admin/usage?month=2026-03').set(auth(adminToken)).expect(200);
    expect(res.body.month).toBe('2026-03');
    expect(res.body.budgetUsd).toBe(20);
    expect(res.body.spentUsd).toBeCloseTo(5, 6);
    expect(res.body.percent).toBe(25);
    expect(res.body.aiEnabled).toBe(true);
    expect(res.body.byPurpose).toEqual([
      { purpose: 'TURN', spentUsd: 2, calls: 2 },
      { purpose: 'FEEDBACK', spentUsd: 3, calls: 1 },
    ]);
    const days = res.body.sessionsByDay as Array<{ day: string; count: number }>;
    expect(days).toHaveLength(31);
    expect(days[0]).toEqual({ day: '2026-03-01', count: 0 });
    expect(days.find((d) => d.day === '2026-03-05')).toEqual({ day: '2026-03-05', count: 5 });
    expect(days.find((d) => d.day === '2026-03-10')).toEqual({ day: '2026-03-10', count: 1 });
    expect(days[30]).toEqual({ day: '2026-03-31', count: 0 });
  });

  it('không lộ email, tên, id người dùng', async () => {
    const res = await http().get('/admin/usage?month=2026-03').set(auth(adminToken)).expect(200);
    const text = JSON.stringify(res.body);
    for (const e of Object.values(emails)) expect(text).not.toContain(e);
    for (const id of ids) expect(text).not.toContain(id);
    expect(text).not.toMatch(/bí mật|Quản trị E2E/);
    expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  });

  it('không gửi month → tháng hiện tại theo giờ VN; ngày trong tháng chỉ tới hôm nay', async () => {
    const res = await http().get('/admin/usage').set(auth(adminToken)).expect(200);
    const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    expect(res.body.month).toBe(today.slice(0, 7));
    const days = res.body.sessionsByDay as Array<{ day: string }>;
    expect(days.at(-1)?.day).toBe(today);
    expect(days).toHaveLength(Number(today.slice(8, 10)));
  });

  it.each(['2026-13', 'abc', '2026-3', '2025-12', '2099-01'])('month=%s → 400', async (month) => {
    await http().get(`/admin/usage?month=${month}`).set(auth(adminToken)).expect(400);
  });

  it('người tìm việc → 403; không token → 401', async () => {
    await http().get('/admin/usage').set(auth(seekerToken)).expect(403);
    await http().get('/admin/usage').expect(401);
  });
});
