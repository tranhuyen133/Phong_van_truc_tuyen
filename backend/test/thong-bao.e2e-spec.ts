import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AiService } from '../src/ai/ai.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { BillingService } from '../src/billing/billing.service.js';
import { FAKE_CHECKSUM_KEY } from '../src/billing/payment-provider.js';
import { signData } from '../src/billing/payos-signature.js';
import { MAIL_TRANSPORT, type MailMessage } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { RetentionService } from '../src/retention/retention.service.js';


/** specs/thong-bao (FR-43): mỗi sự kiện đúng 1 thông báo, chạy lại không nhân đôi, chỉ chủ sở hữu đọc được. */
describe('Thông báo (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let billing: BillingService;
  let retention: RetentionService;
  let trackId = '';
  const stamp = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const transport = { send: async (_m: MailMessage) => undefined };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue(transport)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    billing = mod.get(BillingService);
    retention = mod.get(RetentionService);
    // practice.e2e tạm đẩy chi phí tháng quá trần khi chạy song song; trần đã có test riêng.
    vi.spyOn(mod.get(AiService), 'isOverBudget').mockResolvedValue(false);
    trackId = (await prisma.interviewTrack.findFirstOrThrow({ where: { slug: 'backend' } })).id;
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: `thongbao-e2e-${stamp}` } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.aiUsage.deleteMany({ where: { userId: { in: ids } } });
    await prisma.proGrant.deleteMany({ where: { userId: { in: ids } } });
    await prisma.paymentOrder.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  async function newUser(tag: string, proUntil: Date | null = null) {
    const res = await http()
      .post('/auth/register')
      .send({ email: `thongbao-e2e-${stamp}-${tag}@test.vn`, name: 'Người thử', password: 'Matkhau@123', ageConfirmed: true })
      .expect(201);
    const id = res.body.user.id as string;
    await prisma.user.update({ where: { id }, data: { emailVerifiedAt: new Date(), dataConsentAt: new Date(), proUntil } });
    return { id, token: res.body.accessToken as string };
  }

  const mine = (userId: string) => prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });

  /** Buổi đã có một câu hỏi và một câu trả lời (đủ để chấm). */
  async function answeredSession(userId: string, startedAt = new Date()) {
    return prisma.practiceSession.create({
      data: {
        userId,
        trackId,
        level: 'fresher',
        language: 'vi',
        mainQuestionCount: 3,
        startedAt,
        turns: {
          create: [
            { seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: 'REST là gì?' },
            { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Là kiểu thiết kế API dùng HTTP và tài nguyên.' },
          ],
        },
      },
    });
  }

  it('chấm xong → đúng 1 FEEDBACK_READY; gọi /end lại không thêm', async () => {
    const u = await newUser('cham');
    const s = await answeredSession(u.id);
    await http().post(`/practice-sessions/${s.id}/end`).set(auth(u.token)).expect(200);
    await http().post(`/practice-sessions/${s.id}/end`).set(auth(u.token)).expect(200);
    expect(await mine(u.id)).toEqual([expect.objectContaining({ type: 'FEEDBACK_READY', targetId: s.id, readAt: null })]);
  });

  it('kết thúc buổi chưa trả lời → SESSION_ABANDONED', async () => {
    const u = await newUser('bodo');
    const s = await prisma.practiceSession.create({
      data: { userId: u.id, trackId, level: 'fresher', language: 'vi', mainQuestionCount: 3 },
    });
    await http().post(`/practice-sessions/${s.id}/end`).set(auth(u.token)).expect(200);
    expect(await mine(u.id)).toEqual([expect.objectContaining({ type: 'SESSION_ABANDONED', targetId: s.id })]);
  });

  it('việc quét: buổi quá 24 giờ chuyển ABANDONED và có thông báo; buổi mới giữ nguyên; chạy lại không nhân đôi', async () => {
    // "Bây giờ" giả ở tương lai xa: chỉ hai buổi của test này nằm trong cửa sổ quét 30 ngày, dữ liệu file khác không bị đụng.
    const now = new Date('2999-06-01T00:00:00.000Z');
    const u = await newUser('quet');
    const old = await answeredSession(u.id, new Date(now.getTime() - 25 * 60 * 60 * 1000));
    const fresh = await answeredSession(u.id, new Date(now.getTime() - 60 * 60 * 1000));
    const tooOld = await answeredSession(u.id, new Date(now.getTime() - 31 * DAY));
    await retention.sweepAbandoned(now);
    await retention.sweepAbandoned(now);
    expect((await prisma.practiceSession.findUniqueOrThrow({ where: { id: tooOld.id } })).status).toBe('IN_PROGRESS');
    expect((await prisma.practiceSession.findUniqueOrThrow({ where: { id: old.id } })).status).toBe('ABANDONED');
    expect((await prisma.practiceSession.findUniqueOrThrow({ where: { id: fresh.id } })).status).toBe('IN_PROGRESS');
    expect(await mine(u.id)).toEqual([expect.objectContaining({ type: 'SESSION_ABANDONED', targetId: old.id })]);
  });

  it('thanh toán thành công → PAYMENT_SUCCEEDED; webhook lặp lại không thêm', async () => {
    const u = await newUser('tra');
    const order = await http().post('/billing/orders').set(auth(u.token)).send({ planCode: 'PRO_30' }).expect(201);
    const code = order.body.orderCode as number;
    const data = {
      orderCode: code,
      amount: 99000,
      description: 'PRO',
      accountNumber: '12345678',
      reference: 'TF1',
      transactionDateTime: '2026-12-16 20:00:00',
      currency: 'VND',
      paymentLinkId: `gia-${code}`,
      code: '00',
      desc: 'Thành công',
      counterAccountBankId: '',
      counterAccountName: null,
    };
    const body = { code: '00', desc: 'success', success: true, data, signature: signData(FAKE_CHECKSUM_KEY, data) };
    await http().post('/billing/payos/webhook').send(body).expect(200);
    await http().post('/billing/payos/webhook').send(body).expect(200);
    const row = await prisma.paymentOrder.findUniqueOrThrow({ where: { orderCode: BigInt(code) } });
    expect(await mine(u.id)).toEqual([expect.objectContaining({ type: 'PAYMENT_SUCCEEDED', targetId: row.id })]);
  });

  it('housekeeping: Pro còn ≤ 3 ngày → PRO_EXPIRING; Pro vừa hết → PRO_EXPIRED; chạy lại không nhân đôi', async () => {
    // Năm 2002, không ai khác dùng: housekeeping quét cả DB chung (xem goi-tra-phi-quan-tri, dùng năm 2001).
    const now = new Date('2002-06-01T00:00:00.000Z');
    const soonUntil = new Date(now.getTime() + 2 * DAY);
    const pastUntil = new Date(now.getTime() - 1 * DAY);
    const longAgo = new Date(now.getTime() - 30 * DAY);
    const a = await newUser('sap-het', soonUntil);
    const b = await newUser('da-het', pastUntil);
    const c = await newUser('het-lau', longAgo);
    await billing.housekeeping(now);
    await billing.housekeeping(now);
    expect(await mine(a.id)).toEqual([expect.objectContaining({ type: 'PRO_EXPIRING', targetId: soonUntil.toISOString() })]);
    expect(await mine(b.id)).toEqual([expect.objectContaining({ type: 'PRO_EXPIRED', targetId: pastUntil.toISOString() })]);
    expect(await mine(c.id)).toEqual([]);
  });

  it('API: danh sách mới nhất trước, unreadCount, lọc chưa đọc; đọc một, đọc tất cả; người khác 404', async () => {
    const u = await newUser('api');
    const other = await newUser('khac');
    const t0 = Date.now();
    const n1 = await prisma.notification.create({
      data: { userId: u.id, type: 'PRO_EXPIRING', targetId: 'x1', createdAt: new Date(t0 - 2000) },
    });
    const n2 = await prisma.notification.create({
      data: { userId: u.id, type: 'PRO_EXPIRED', targetId: 'x2', createdAt: new Date(t0 - 1000) },
    });
    const theirs = await prisma.notification.create({ data: { userId: other.id, type: 'PRO_EXPIRED', targetId: 'y' } });

    const all = await http().get('/notifications').set(auth(u.token)).expect(200);
    expect(all.body.unreadCount).toBe(2);
    expect(all.body.items.map((i: { id: string }) => i.id)).toEqual([n2.id, n1.id]);
    expect(Object.keys(all.body.items[0]).sort()).toEqual(['createdAt', 'id', 'readAt', 'targetId', 'type']);

    await http().post(`/notifications/${n1.id}/read`).set(auth(u.token)).expect(204);
    await http().post(`/notifications/${n1.id}/read`).set(auth(u.token)).expect(204);
    await http().post(`/notifications/${theirs.id}/read`).set(auth(u.token)).expect(404);
    await http().post('/notifications/khong-phai-uuid/read').set(auth(u.token)).expect(400);

    const unread = await http().get('/notifications?filter=unread').set(auth(u.token)).expect(200);
    expect(unread.body.items.map((i: { id: string }) => i.id)).toEqual([n2.id]);
    expect((await http().get('/notifications/unread-count').set(auth(u.token)).expect(200)).body).toEqual({ count: 1 });

    expect((await http().post('/notifications/read-all').set(auth(u.token)).expect(200)).body).toEqual({ count: 1 });
    expect((await http().get('/notifications/unread-count').set(auth(u.token)).expect(200)).body).toEqual({ count: 0 });
    expect((await prisma.notification.findUniqueOrThrow({ where: { id: theirs.id } })).readAt).toBeNull();
    await http().get('/notifications?filter=sai').set(auth(u.token)).expect(400);
  });

  it('xóa dữ liệu luyện tập → mất thông báo về buổi, giữ thông báo về Pro', async () => {
    const u = await newUser('xoa');
    const s = await answeredSession(u.id);
    await prisma.notification.createMany({
      data: [
        { userId: u.id, type: 'FEEDBACK_READY', targetId: s.id },
        { userId: u.id, type: 'PRO_EXPIRED', targetId: 'z' },
      ],
    });
    await http().delete('/me/practice-data').set(auth(u.token)).expect(204);
    expect((await mine(u.id)).map((n) => n.type)).toEqual(['PRO_EXPIRED']);
  });

  it('xóa tài khoản → mất hết thông báo (khóa ngoại cascade)', async () => {
    const u = await newUser('xoa-tk');
    await prisma.notification.create({ data: { userId: u.id, type: 'PRO_EXPIRED', targetId: 'z' } });
    await http().delete('/me').set(auth(u.token)).send({ password: 'Matkhau@123' }).expect(204);
    expect(await prisma.notification.count({ where: { userId: u.id } })).toBe(0);
  });
});
