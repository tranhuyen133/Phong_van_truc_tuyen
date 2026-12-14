import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { BudgetAlertService, type BudgetAlertConfig } from '../src/ai/budget-alert.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MailService } from '../src/mail/mail.service.js';
import { MAIL_TRANSPORT, type MailMessage, type MailTransport } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

type TransportMode = 'ok' | 'fail' | 'hang';

/** Hộp thư giả điều khiển được: 'ok' ghi thư vào `sent`, 'fail' ném lỗi, 'hang' trả promise không bao giờ xong. */
class ControllableTransport implements MailTransport {
  mode: TransportMode = 'ok';
  readonly sent: MailMessage[] = [];
  attempts = 0;

  send(message: MailMessage): Promise<void> {
    this.attempts += 1;
    if (this.mode === 'fail') return Promise.reject(new Error('SMTP giả: kết nối bị từ chối'));
    // Không dùng timer: promise treo không giữ tiến trình.
    if (this.mode === 'hang') return new Promise<void>(() => undefined);
    this.sent.push(message);
    return Promise.resolve();
  }
}

// FR-23 (T4): lỗi khi gửi, gửi treo, giành lại sau 5 phút, thiếu người nhận.
// Chỉ dùng các tháng năm 2097 (T3 dùng 2098, T1 dùng 2099), mỗi test một tháng riêng. Cần Postgres đã migrate.
describe('Cảnh báo chi phí: lỗi khi gửi và thiếu người nhận (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let mail: MailService;
  const transport = new ControllableTransport();

  const ADMIN = 'admin-loi@test.vn';
  const USER_PREFIX = 'canhbao-loi-e2e-';
  // Trần 1 USD = 1 000 000 micro; 810 000 là 81%.
  const config: BudgetAlertConfig = { monthlyBudgetUsd: 1, adminEmail: ADMIN, sendTimeoutMs: 50 };

  // Khoảng đủ rộng bao trọn năm 2097 theo cả giờ UTC lẫn giờ VN.
  const yearFrom = new Date('2096-12-31T00:00:00.000Z');
  const yearTo = new Date('2098-01-01T00:00:00.000Z');

  let errorSpy: MockInstance<Logger['error']>;

  async function cleanup(): Promise<void> {
    await prisma.aiUsage.deleteMany({ where: { createdAt: { gte: yearFrom, lt: yearTo } } });
    await prisma.budgetAlert.deleteMany({
      where: { month: { gte: new Date('2097-01-01T00:00:00.000Z'), lt: new Date('2098-01-01T00:00:00.000Z') } },
    });
    await prisma.user.deleteMany({ where: { email: { startsWith: USER_PREFIX } } });
  }

  const addCost = (costUsdMicros: number, createdAtIso: string) =>
    prisma.aiUsage.create({
      data: {
        purpose: 'TURN',
        model: 'test',
        inputTokens: 0,
        outputTokens: 0,
        costUsdMicros: BigInt(costUsdMicros),
        createdAt: new Date(createdAtIso),
        userId: null,
        sessionId: null,
      },
    });

  const rowsOf = (month: string) =>
    prisma.budgetAlert.findMany({ where: { month: new Date(`${month}T00:00:00.000Z`) } });

  /** Lùi claimed_at của tháng về `minutes` phút trước (theo đồng hồ Postgres). */
  const backdateClaim = (month: string, minutes: number) =>
    prisma.$executeRaw`UPDATE budget_alerts SET claimed_at = now() - make_interval(mins => ${minutes}::int) WHERE month = ${month}::date`;

  /** Service mới (sentMonth trống) với cấu hình cho trước. */
  const newService = (cfg: BudgetAlertConfig = config) => new BudgetAlertService(prisma, mail, cfg);

  /** Toàn bộ tham số của các lần gọi Logger.error, gộp thành chuỗi để dò nội dung. */
  const loggedErrors = (): string =>
    errorSpy.mock.calls
      .map((args) => args.map((a) => (a instanceof Error ? `${a.message}\n${a.stack ?? ''}` : String(a))).join(' '))
      .join('\n');

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue(transport)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    mail = mod.get(MailService);
    await cleanup();
    await prisma.user.create({
      data: { email: `${USER_PREFIX}${Date.now()}@test.vn`, name: 'Cảnh báo lỗi e2e', passwordHash: null },
    });
  });

  beforeEach(() => {
    transport.mode = 'ok';
    transport.sent.length = 0;
    transport.attempts = 0;
    errorSpy = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    transport.mode = 'ok';
    errorSpy.mockRestore();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('Gửi lỗi → checkAfterUsage không ném lỗi; dòng tháng còn, sent_at null; có log error và log không chứa tiêu đề hay người nhận thư', async () => {
    await addCost(810_000, '2097-02-10T05:00:00.000Z');
    transport.mode = 'fail';

    await expect(newService().checkAfterUsage(new Date('2097-02-15T05:00:00.000Z'))).resolves.toBeUndefined();

    expect(transport.attempts).toBe(1);
    expect(transport.sent).toHaveLength(0);
    const rows = await rowsOf('2097-02-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeNull();

    expect(errorSpy).toHaveBeenCalled();
    const logs = loggedErrors();
    expect(logs).not.toContain('Chi phí AI tháng');
    expect(logs).not.toContain(ADMIN);
  });

  it('Sau khi gửi lỗi, gọi lại ngay (transport đã bình thường) → không gửi vì quyền gửi còn giữ trong 5 phút', async () => {
    await addCost(810_000, '2097-03-10T05:00:00.000Z');
    const now = new Date('2097-03-15T05:00:00.000Z');
    const svc = newService();

    transport.mode = 'fail';
    await expect(svc.checkAfterUsage(now)).resolves.toBeUndefined();

    transport.mode = 'ok';
    await expect(svc.checkAfterUsage(now)).resolves.toBeUndefined();

    expect(transport.sent).toHaveLength(0);
    const rows = await rowsOf('2097-03-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeNull();
  });

  it('Gửi lỗi, quyền gửi đã giành quá 5 phút (lùi claimed_at 6 phút) → lần gọi sau gửi đúng 1 thư và sent_at khác null', async () => {
    await addCost(810_000, '2097-04-10T05:00:00.000Z');
    const now = new Date('2097-04-15T05:00:00.000Z');
    const svc = newService();

    transport.mode = 'fail';
    await expect(svc.checkAfterUsage(now)).resolves.toBeUndefined();
    expect((await rowsOf('2097-04-01'))[0]?.sentAt).toBeNull();

    await backdateClaim('2097-04-01', 6);
    transport.mode = 'ok';
    await expect(svc.checkAfterUsage(now)).resolves.toBeUndefined();

    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].to).toBe(ADMIN);
    expect(transport.sent[0].subject).toContain('04/2097');
    const rows = await rowsOf('2097-04-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeInstanceOf(Date);
  });

  it('Đã giành quyền nhưng chưa gửi xong, claimed_at mới 2 phút → không gửi', async () => {
    await addCost(810_000, '2097-05-10T05:00:00.000Z');
    const svc = newService();
    // Mô phỏng một tiến trình khác đã giành quyền và đang gửi.
    expect(await svc.claim('2097-05-01', 810_000n, 1_000_000n)).toBe(true);
    await backdateClaim('2097-05-01', 2);

    await expect(svc.checkAfterUsage(new Date('2097-05-15T05:00:00.000Z'))).resolves.toBeUndefined();

    expect(transport.attempts).toBe(0);
    expect(transport.sent).toHaveLength(0);
    const rows = await rowsOf('2097-05-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeNull();
  });

  it(
    'Gửi treo, giới hạn 50 ms → checkAfterUsage kết thúc trong dưới 2 giây, sent_at null, có log error',
    async () => {
      await addCost(810_000, '2097-06-10T05:00:00.000Z');
      transport.mode = 'hang';

      const started = Date.now();
      await expect(newService().checkAfterUsage(new Date('2097-06-15T05:00:00.000Z'))).resolves.toBeUndefined();
      expect(Date.now() - started).toBeLessThan(2000);

      expect(transport.attempts).toBe(1);
      const rows = await rowsOf('2097-06-01');
      expect(rows).toHaveLength(1);
      expect(rows[0].sentAt).toBeNull();
      expect(errorSpy).toHaveBeenCalled();
      const logs = loggedErrors();
      expect(logs).not.toContain('Chi phí AI tháng');
      expect(logs).not.toContain(ADMIN);
    },
    5000,
  );

  it('Thiếu người nhận (adminEmail null), chi phí vượt 80% → không gửi thư, không có dòng budget_alerts', async () => {
    await addCost(810_000, '2097-07-10T05:00:00.000Z');
    const svc = newService({ ...config, adminEmail: null });

    await expect(svc.checkAfterUsage(new Date('2097-07-15T05:00:00.000Z'))).resolves.toBeUndefined();

    expect(transport.attempts).toBe(0);
    expect(await rowsOf('2097-07-01')).toHaveLength(0);
  });
});
