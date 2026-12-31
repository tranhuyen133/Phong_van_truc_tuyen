import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { BillingService } from '../src/billing/billing.service.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** Gói trả phí T5: quản trị (đơn, doanh thu, cấp Pro tay) và việc định kỳ (đơn hết hạn, nhắc hết hạn Pro). */
describe('Gói trả phí: quản trị và việc định kỳ (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let billing: BillingService;
  let adminToken = '';
  let seekerToken = '';
  let adminId = '';
  const stamp = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const HOUR = 60 * 60 * 1000;
  const inbox: MailMessage[] = [];
  const prefix = `goi-qt-${stamp}`;
  // Mã đơn riêng của file (không trùng mã sinh theo thời gian của file khác).
  let next = 900_000_000_000 + (stamp % 1_000_000) * 10;
  const made: bigint[] = [];
  const code = () => {
    const c = BigInt(next++);
    made.push(c);
    return c;
  };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue({ send: async (m: MailMessage) => void inbox.push(m) })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    billing = mod.get(BillingService);
    const jwt = mod.get(JwtService);
    const admin = await prisma.user.create({ data: { email: `${prefix}-admin@test.vn`, name: 'QT', passwordHash: 'x', role: 'ADMIN' } });
    const seeker = await prisma.user.create({ data: { email: `${prefix}-seeker@test.vn`, name: 'Người mua bí mật', passwordHash: 'x' } });
    adminId = admin.id;
    adminToken = await jwt.signAsync({ sub: admin.id, email: admin.email });
    seekerToken = await jwt.signAsync({ sub: seeker.id, email: seeker.email });
  });

  beforeEach(() => {
    inbox.length = 0;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: prefix } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.proGrant.deleteMany({ where: { OR: [{ userId: { in: ids } }, { adminId }] } });
    await prisma.paymentOrder.deleteMany({ where: { OR: [{ userId: { in: ids } }, { orderCode: { in: made } }] } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const mkUser = (tag: string, proUntil: Date | null = null) =>
    prisma.user.create({ data: { email: `${prefix}-${tag}@test.vn`, name: `Người ${tag}`, passwordHash: 'x', proUntil } });

  it('danh sách đơn tháng 02/2026 (giờ VN): doanh thu chỉ tính PAID trong tháng; không có email/tên; chỉ ADMIN', async () => {
    const u = await mkUser('dt');
    const order = (status: 'PAID' | 'PENDING' | 'AMOUNT_MISMATCH', createdAt: string, paidAt: string | null) =>
      prisma.paymentOrder.create({
        data: {
          orderCode: code(),
          userId: u.id,
          planCode: 'PRO_30',
          amountVnd: 99000,
          status,
          createdAt: new Date(createdAt),
          paidAt: paidAt ? new Date(paidAt) : null,
        },
      });
    await order('PAID', '2026-02-01T00:05:00+07:00', '2026-02-01T00:06:00+07:00');
    await order('PAID', '2026-02-28T23:30:00+07:00', '2026-02-28T23:31:00+07:00');
    await order('PENDING', '2026-02-10T10:00:00+07:00', null);
    await order('AMOUNT_MISMATCH', '2026-02-11T10:00:00+07:00', null);
    // Trả lúc 00:10 ngày 1/3 giờ VN: thuộc tháng 3.
    await order('PAID', '2026-02-28T23:50:00+07:00', '2026-03-01T00:10:00+07:00');

    const res = await http().get('/admin/billing/orders?month=2026-02').set(auth(adminToken)).expect(200);
    expect(res.body).toMatchObject({ month: '2026-02', revenueVnd: 198000, paidCount: 2 });
    expect(res.body.orders).toHaveLength(5);
    expect(Object.keys(res.body.orders[0]).sort()).toEqual(['amountVnd', 'createdAt', 'orderCode', 'paidAt', 'planCode', 'status']);
    expect(JSON.stringify(res.body)).not.toMatch(/@|bí mật/);
    const st = await http().get('/admin/billing/orders?month=2026-02&status=AMOUNT_MISMATCH').set(auth(adminToken)).expect(200);
    expect(st.body.orders.map((o: { status: string }) => o.status)).toEqual(['AMOUNT_MISMATCH']);

    await http().get('/admin/billing/orders?month=2026-02').set(auth(seekerToken)).expect(403);
    await http().get('/admin/billing/orders?month=2026-13').set(auth(adminToken)).expect(400);
    await http().get('/admin/billing/orders?month=2026-02&status=XYZ').set(auth(adminToken)).expect(400);
  });

  it('cấp Pro thủ công theo email: cộng ngày, ghi sổ ADMIN có lý do; sai dữ liệu → 400; email lạ → 404; không phải ADMIN → 403', async () => {
    const u = await mkUser('tang');
    const before = Date.now();
    const res = await http()
      .post('/admin/billing/grants')
      .set(auth(adminToken))
      .send({ email: `${prefix}-tang@test.vn`, days: 7, reason: 'Hoàn tiền tay đơn lỗi' })
      .expect(201);
    const until = new Date(res.body.proUntil).getTime();
    expect(until).toBeGreaterThanOrEqual(before + 7 * DAY - 1000);
    expect(until).toBeLessThanOrEqual(Date.now() + 7 * DAY + 1000);
    expect(await prisma.proGrant.findMany({ where: { userId: u.id } })).toEqual([
      expect.objectContaining({ days: 7, source: 'ADMIN', adminId, reason: 'Hoàn tiền tay đơn lỗi', orderId: null }),
    ]);

    const bad = (body: object) => http().post('/admin/billing/grants').set(auth(adminToken)).send(body).expect(400);
    await bad({ email: `${prefix}-tang@test.vn`, days: 0, reason: 'x lý do' });
    await bad({ email: `${prefix}-tang@test.vn`, days: 400, reason: 'x lý do' });
    await bad({ email: `${prefix}-tang@test.vn`, days: 7 });
    await http()
      .post('/admin/billing/grants')
      .set(auth(adminToken))
      .send({ email: `${prefix}-khong-co@test.vn`, days: 7, reason: 'Tặng thử' })
      .expect(404);
    await http()
      .post('/admin/billing/grants')
      .set(auth(seekerToken))
      .send({ email: `${prefix}-tang@test.vn`, days: 7, reason: 'Tặng thử' })
      .expect(403);
  });

  it('việc định kỳ: đơn PENDING quá 24 giờ → EXPIRED, đơn mới hơn giữ nguyên', async () => {
    const u = await mkUser('het-han-don');
    const now = new Date();
    const old = await prisma.paymentOrder.create({
      data: { orderCode: code(), userId: u.id, planCode: 'PRO_30', amountVnd: 99000, createdAt: new Date(now.getTime() - 25 * HOUR) },
    });
    const fresh = await prisma.paymentOrder.create({
      data: { orderCode: code(), userId: u.id, planCode: 'PRO_30', amountVnd: 99000, createdAt: new Date(now.getTime() - 23 * HOUR) },
    });
    await billing.housekeeping(now);
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: old.id } })).status).toBe('EXPIRED');
    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: fresh.id } })).status).toBe('PENDING');
  });

  it('việc định kỳ: nhắc một lần khi Pro còn ≤ 3 ngày; gia hạn rồi thì lần hết hạn sau nhắc lại', async () => {
    // "Bây giờ" giả ở năm 2001: housekeeping quét cả DB chung, nên giờ tương lai sẽ làm hết hạn đơn của file khác, còn giờ thật
    // thì file khác (thong-bao dùng năm 2002) có thể nhắc hộ trước.
    const now = new Date('2001-06-01T00:00:00.000Z');
    const sap = await mkUser('sap-het', new Date(now.getTime() + 2.5 * DAY));
    await mkUser('con-lau', new Date(now.getTime() + 5 * DAY));
    await mkUser('da-het', new Date(now.getTime() - DAY));

    await billing.housekeeping(now);
    await billing.housekeeping(now);
    const mine = () => inbox.filter((m) => m.to.startsWith(prefix));
    expect(mine().map((m) => m.to)).toEqual([`${prefix}-sap-het@test.vn`]);
    expect(mine()[0].subject).toContain('sắp hết hạn');

    inbox.length = 0;
    const later = new Date(now.getTime() + 30 * DAY);
    await prisma.user.update({ where: { id: sap.id }, data: { proUntil: new Date(later.getTime() + 2 * DAY) } });
    await billing.housekeeping(later);
    expect(mine().map((m) => m.to)).toEqual([`${prefix}-sap-het@test.vn`]);
  });
});
