import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { FAKE_CHECKSUM_KEY } from '../src/billing/payment-provider.js';
import { signData } from '../src/billing/payos-signature.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Gói trả phí T4: webhook payOS (nhà cung cấp giả của môi trường test, ký bằng khóa giả công khai) và đường mô phỏng thanh toán.
 */
describe('Gói trả phí: webhook payOS (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const stamp = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const inbox: MailMessage[] = [];
  const transport = { send: async (m: MailMessage) => void inbox.push(m) };
  const adminBefore = process.env.ADMIN_ALERT_EMAIL;

  beforeAll(async () => {
    process.env.ADMIN_ALERT_EMAIL = `quan-tri-${stamp}@test.vn`;
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue(transport)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
  });

  beforeEach(() => {
    inbox.length = 0;
  });

  afterAll(async () => {
    if (adminBefore === undefined) delete process.env.ADMIN_ALERT_EMAIL;
    else process.env.ADMIN_ALERT_EMAIL = adminBefore;
    const users = await prisma.user.findMany({ where: { email: { startsWith: `goi-wh-${stamp}` } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.proGrant.deleteMany({ where: { userId: { in: ids } } });
    await prisma.paymentOrder.deleteMany({ where: { userId: { in: ids } } });
    await prisma.paymentOrder.deleteMany({ where: { orderCode: { in: codesOfDeleted } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });
  const codesOfDeleted: bigint[] = [];

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function buyer(tag: string, proUntil: Date | null = null) {
    const email = `goi-wh-${stamp}-${tag}@test.vn`;
    const res = await http()
      .post('/auth/register')
      .send({ email, name: 'Người mua', password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date(), proUntil } });
    const token = res.body.accessToken as string;
    const order = await http().post('/billing/orders').set(auth(token)).send({ planCode: 'PRO_30' }).expect(201);
    inbox.length = 0;
    return { id, email, token, orderCode: order.body.orderCode as number };
  }

  const paidData = (orderCode: number, amount = 99000, code = '00') => ({
    orderCode,
    amount,
    description: 'PRO',
    accountNumber: '12345678',
    reference: 'TF1',
    transactionDateTime: '2026-12-15 20:00:00',
    currency: 'VND',
    paymentLinkId: `gia-${orderCode}`,
    code,
    desc: code === '00' ? 'Thành công' : 'Lỗi',
    counterAccountBankId: '',
    counterAccountName: null,
  });
  const hook = (data: Record<string, unknown>, key = FAKE_CHECKSUM_KEY) =>
    http().post('/billing/payos/webhook').send({ code: '00', desc: 'success', success: true, data, signature: signData(key, data) });

  const userRow = (id: string) => prisma.user.findUniqueOrThrow({ where: { id }, select: { proUntil: true } });
  const orderRow = (orderCode: number) => prisma.paymentOrder.findUniqueOrThrow({ where: { orderCode: BigInt(orderCode) } });

  it('chữ ký sai hoặc thiếu → 400, không đổi gì', async () => {
    const b = await buyer('sai-ky');
    await hook(paidData(b.orderCode), 'khoa-khac').expect(400);
    await http().post('/billing/payos/webhook').send({ data: paidData(b.orderCode) }).expect(400);
    expect((await orderRow(b.orderCode)).status).toBe('PENDING');
    expect((await userRow(b.id)).proUntil).toBeNull();
  });

  it('đúng chữ ký + đúng số tiền → PAID, Pro 30 ngày, ghi sổ, email xác nhận; trang kết quả thấy PAID', async () => {
    const b = await buyer('dung');
    const before = Date.now();
    await hook(paidData(b.orderCode)).expect(200);
    const o = await orderRow(b.orderCode);
    expect(o.status).toBe('PAID');
    expect(o.paidAt).not.toBeNull();
    const until = (await userRow(b.id)).proUntil!.getTime();
    expect(until).toBeGreaterThanOrEqual(before + 30 * DAY - 1000);
    expect(until).toBeLessThanOrEqual(Date.now() + 30 * DAY + 1000);
    const grants = await prisma.proGrant.findMany({ where: { userId: b.id } });
    expect(grants).toEqual([expect.objectContaining({ days: 30, source: 'ORDER', orderId: o.id })]);
    await new Promise((r) => setTimeout(r, 50));
    expect(inbox.map((m) => m.to)).toEqual([b.email]);
    expect(inbox[0].subject).toContain('Pro');
    expect(inbox[0].text).toContain('99.000');

    const st = await http().get(`/billing/orders/${b.orderCode}`).set(auth(b.token)).expect(200);
    expect(st.body.status).toBe('PAID');
    expect(new Date(st.body.proUntil).getTime()).toBe(until);
    expect((await http().get('/me/practice-quota').set(auth(b.token)).expect(200)).body.limit).toBe(10);
  });

  it('đang Pro còn 5 ngày: mua thêm thì cộng dồn vào ngày hết hạn cũ', async () => {
    const old = new Date(Date.now() + 5 * DAY);
    const b = await buyer('cong-don', old);
    await hook(paidData(b.orderCode)).expect(200);
    expect((await userRow(b.id)).proUntil!.getTime()).toBe(old.getTime() + 30 * DAY);
  });

  it('webhook trùng (lần lượt và 5 cái cùng lúc) → chỉ cộng 30 ngày một lần, một dòng sổ', async () => {
    const b = await buyer('trung');
    await Promise.all(Array.from({ length: 5 }, () => hook(paidData(b.orderCode)).expect(200)));
    await hook(paidData(b.orderCode)).expect(200);
    expect(await prisma.proGrant.count({ where: { userId: b.id } })).toBe(1);
    const until = (await userRow(b.id)).proUntil!.getTime();
    expect(until).toBeLessThanOrEqual(Date.now() + 30 * DAY + 1000);
  });

  it('số tiền lệch → AMOUNT_MISMATCH, không bật Pro, báo quản trị', async () => {
    const b = await buyer('lech');
    await hook(paidData(b.orderCode, 10000)).expect(200);
    expect((await orderRow(b.orderCode)).status).toBe('AMOUNT_MISMATCH');
    expect((await userRow(b.id)).proUntil).toBeNull();
    await new Promise((r) => setTimeout(r, 50));
    expect(inbox.map((m) => m.to)).toEqual([`quan-tri-${stamp}@test.vn`]);
    expect(inbox[0].text).toContain(String(b.orderCode));
  });

  it('đơn đã hủy mà payOS báo đã trả → vẫn PAID và bật Pro (tiền đã vào tài khoản)', async () => {
    const b = await buyer('da-huy');
    await http().post(`/billing/orders/${b.orderCode}/cancel`).set(auth(b.token)).expect(200);
    await hook(paidData(b.orderCode)).expect(200);
    expect((await orderRow(b.orderCode)).status).toBe('PAID');
    expect((await userRow(b.id)).proUntil).not.toBeNull();
  });

  it('mã đơn không có, hoặc giao dịch không thành công (code khác "00") → 200, không đổi gì', async () => {
    await hook(paidData(123)).expect(200);
    const b = await buyer('khong-thanh-cong');
    await hook(paidData(b.orderCode, 99000, '01')).expect(200);
    expect((await orderRow(b.orderCode)).status).toBe('PENDING');
  });

  it('người mua đã xóa tài khoản → đơn vẫn PAID (đối soát), không cộng ngày cho ai', async () => {
    const b = await buyer('da-xoa');
    codesOfDeleted.push(BigInt(b.orderCode));
    await prisma.user.delete({ where: { id: b.id } });
    await hook(paidData(b.orderCode)).expect(200);
    const o = await orderRow(b.orderCode);
    expect(o).toMatchObject({ status: 'PAID', userId: null });
    expect(await prisma.proGrant.count({ where: { orderId: o.id } })).toBe(0);
  });

  it('mô phỏng thanh toán (chỉ nhà cung cấp giả): chủ đơn bấm "trả" → PAID; người khác → 404', async () => {
    const b = await buyer('gia');
    const other = await buyer('gia-khac');
    await http().post(`/billing/fake/pay/${b.orderCode}`).set(auth(other.token)).expect(404);
    const res = await http().post(`/billing/fake/pay/${b.orderCode}`).set(auth(b.token)).expect(200);
    expect(res.body.status).toBe('PAID');
    expect((await userRow(b.id)).proUntil).not.toBeNull();
  });
});
