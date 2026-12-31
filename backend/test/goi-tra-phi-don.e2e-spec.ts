import { INestApplication, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import {
  FakePaymentProvider,
  PAYMENT_PROVIDER,
  type CreateLinkInput,
  type CreatedLink,
  type PaymentProvider,
} from '../src/billing/payment-provider.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** Nhà cung cấp giả theo kịch bản: bật/tắt mua, làm lỗi lần tạo link kế tiếp, ghi lại lời gọi. */
class ScriptedProvider implements PaymentProvider {
  purchasable = true;
  readonly isFake = true;
  failNext = false;
  created: CreateLinkInput[] = [];
  cancelled: number[] = [];
  private readonly inner = new FakePaymentProvider('http://app.test');
  async createLink(input: CreateLinkInput): Promise<CreatedLink> {
    this.created.push(input);
    if (this.failNext) {
      this.failNext = false;
      throw new ServiceUnavailableException('Cổng thanh toán đang bận, bạn thử lại sau.');
    }
    return this.inner.createLink(input);
  }
  async cancelLink(orderCode: number): Promise<void> {
    this.cancelled.push(orderCode);
  }
  verifyWebhook(body: unknown) {
    return this.inner.verifyWebhook(body);
  }
}

/** Gói trả phí T3: gói, gói của tôi, tạo đơn, xem đơn, hủy đơn. */
describe('Gói trả phí: tạo đơn (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const provider = new ScriptedProvider();
  const stamp = Date.now();

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PAYMENT_PROVIDER)
      .useValue(provider)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  beforeEach(() => {
    provider.purchasable = true;
    provider.failNext = false;
    provider.created = [];
    provider.cancelled = [];
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: `goi-don-${stamp}` } }, select: { id: true } });
    await prisma.paymentOrder.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: `goi-don-${stamp}` } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function user(tag: string, verified = true): Promise<{ token: string; id: string }> {
    const res = await http()
      .post('/auth/register')
      .send({ email: `goi-don-${stamp}-${tag}@test.vn`, name: 'Người mua', password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    if (verified) await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date() } });
    return { token: res.body.accessToken as string, id };
  }

  it('GET /billing/plans (không cần đăng nhập): hai gói, lượt miễn phí theo PRACTICE_DAILY_LIMIT, mua được', async () => {
    const res = await http().get('/billing/plans').expect(200);
    expect(res.body).toEqual({
      purchasable: true,
      plans: [
        { code: 'FREE', name: 'Miễn phí', priceVnd: 0, days: 0, dailyLimit: 3, cvAiDaily: 2, cvRewriteDaily: 10 },
        { code: 'PRO_30', name: 'Pro 30 ngày', priceVnd: 99000, days: 30, dailyLimit: 10, cvAiDaily: 10, cvRewriteDaily: 50 },
      ],
    });
    provider.purchasable = false;
    expect((await http().get('/billing/plans').expect(200)).body.purchasable).toBe(false);
  });

  it('GET /billing/me: người mới là gói miễn phí, chưa có đơn; cần đăng nhập', async () => {
    await http().get('/billing/me').expect(401);
    const u = await user('me');
    expect((await http().get('/billing/me').set(auth(u.token)).expect(200)).body).toEqual({
      plan: 'FREE',
      proUntil: null,
      orders: [],
    });
  });

  it('tạo đơn: số tiền lấy từ gói (gửi số tiền lên → 400, quy ước forbidNonWhitelisted), link về trang kết quả, đơn PENDING', async () => {
    const u = await user('tao');
    await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30', amountVnd: 1000 }).expect(400);
    const res = await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(201);
    expect(res.body).toMatchObject({ status: 'PENDING', amountVnd: 99000, planCode: 'PRO_30' });
    const orderCode = res.body.orderCode as number;
    expect(Number.isSafeInteger(orderCode) && orderCode > 0).toBe(true);
    expect(res.body.checkoutUrl).toBe(`http://app.test/goi/thanh-toan-gia?ma=${orderCode}`);

    const sent = provider.created[0];
    expect(sent).toMatchObject({ orderCode, amount: 99000 });
    expect(sent.description.length).toBeLessThanOrEqual(9);
    expect(sent.returnUrl).toMatch(new RegExp(`/goi/ket-qua\\?ma=${orderCode}$`));
    expect(sent.cancelUrl).toMatch(new RegExp(`/goi/ket-qua\\?ma=${orderCode}&huy=1$`));
    expect(sent.expiredAt).toBeGreaterThan(Math.floor(Date.now() / 1000) + 14 * 60);
    expect(sent.expiredAt).toBeLessThanOrEqual(Math.floor(Date.now() / 1000) + 15 * 60 + 5);

    const row = await prisma.paymentOrder.findUniqueOrThrow({ where: { orderCode: BigInt(orderCode) } });
    expect(row).toMatchObject({ userId: u.id, amountVnd: 99000, status: 'PENDING', paymentLinkId: `gia-${orderCode}` });

    const me = await http().get('/billing/me').set(auth(u.token)).expect(200);
    expect(me.body.orders).toEqual([expect.objectContaining({ orderCode, status: 'PENDING', amountVnd: 99000, paidAt: null })]);
  });

  it('tạo đơn: email chưa xác minh → 403; gói FREE, gói lạ → 400; chưa mở bán → 503', async () => {
    const chua = await user('chua-xac-minh', false);
    const r = await http().post('/billing/orders').set(auth(chua.token)).send({ planCode: 'PRO_30' }).expect(403);
    expect(r.body.code).toBe('EMAIL_NOT_VERIFIED');
    const u = await user('sai-goi');
    await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'FREE' }).expect(400);
    await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'VIP' }).expect(400);
    await http().post('/billing/orders').set(auth(u.token)).send({}).expect(400);
    provider.purchasable = false;
    await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(503);
    expect(await prisma.paymentOrder.count({ where: { userId: u.id } })).toBe(0);
  });

  it('payOS lỗi khi tạo link → 503, đơn FAILED', async () => {
    const u = await user('loi');
    provider.failNext = true;
    const r = await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(503);
    expect(r.body.message).toContain('Cổng thanh toán đang bận');
    const rows = await prisma.paymentOrder.findMany({ where: { userId: u.id } });
    expect(rows.map((o) => o.status)).toEqual(['FAILED']);
  });

  it('quá 5 đơn trong một giờ → 429', async () => {
    const u = await user('spam');
    for (let i = 0; i < 5; i++) await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(201);
    await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(429);
  });

  it('xem đơn: chủ đơn 200; người khác, mã lạ → 404', async () => {
    const u = await user('xem');
    const other = await user('xem-khac');
    const { orderCode } = (await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(201)).body;
    const res = await http().get(`/billing/orders/${orderCode}`).set(auth(u.token)).expect(200);
    expect(res.body).toEqual({ orderCode, planCode: 'PRO_30', amountVnd: 99000, status: 'PENDING', paidAt: null, proUntil: null });
    await http().get(`/billing/orders/${orderCode}`).set(auth(other.token)).expect(404);
    await http().get('/billing/orders/123abc').set(auth(u.token)).expect(404);
    await http().get('/billing/orders/999999999999999').set(auth(u.token)).expect(404);
  });

  it('hủy đơn: PENDING → CANCELLED và hủy link payOS; đơn đã trả thì giữ nguyên; người khác → 404', async () => {
    const u = await user('huy');
    const other = await user('huy-khac');
    const { orderCode } = (await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(201)).body;
    await http().post(`/billing/orders/${orderCode}/cancel`).set(auth(other.token)).expect(404);
    expect((await http().post(`/billing/orders/${orderCode}/cancel`).set(auth(u.token)).expect(200)).body.status).toBe('CANCELLED');
    expect(provider.cancelled).toEqual([orderCode]);

    await prisma.paymentOrder.update({ where: { orderCode: BigInt(orderCode) }, data: { status: 'PAID', paidAt: new Date() } });
    expect((await http().post(`/billing/orders/${orderCode}/cancel`).set(auth(u.token)).expect(200)).body.status).toBe('PAID');
  });
});
