import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BUDGET_ALERT_CONFIG,
  BudgetAlertService,
  type BudgetAlertConfig,
} from '../src/ai/budget-alert.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MailService } from '../src/mail/mail.service.js';
import { MAIL_TRANSPORT, type MailMessage, type MailTransport } from '../src/mail/mail.types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/** Hộp thư giả: ghi lại mọi thư "đã gửi". */
class FakeTransport implements MailTransport {
  readonly sent: MailMessage[] = [];
  send(message: MailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }
}

// FR-23 (T3): luồng checkAfterUsage khi mọi thứ bình thường.
// Chỉ dùng các tháng năm 2098 (file T1 dùng 2099) để không đụng dữ liệu thật hay file test khác. Cần Postgres đã migrate.
describe('Cảnh báo chi phí: luồng kiểm tra sau mỗi lần ghi ai_usage (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let alerts: BudgetAlertService;
  let mail: MailService;
  const transport = new FakeTransport();

  const ADMIN = 'admin-canh-bao@test.vn';
  const config: BudgetAlertConfig = { monthlyBudgetUsd: 1, adminEmail: ADMIN, sendTimeoutMs: 30_000 }; // trần 1 000 000 micro, 80% = 800 000
  const USER_PREFIX = 'canhbao-e2e-';
  let userId = '';

  // Dấu riêng của file này trong ai_usage: dọn theo dấu, không theo khoảng ngày (tránh xóa nhầm dữ liệu file khác).
  const MODEL = 'test-fr23-luong';

  async function cleanup(): Promise<void> {
    await prisma.aiUsage.deleteMany({ where: { model: MODEL } });
    await prisma.budgetAlert.deleteMany({
      where: { month: { gte: new Date('2098-01-01T00:00:00.000Z'), lt: new Date('2099-01-01T00:00:00.000Z') } },
    });
    await prisma.user.deleteMany({ where: { email: { startsWith: USER_PREFIX } } });
  }

  /** Chèn một khoản chi phí AI tại thời điểm (UTC) cho trước. */
  const addCost = (costUsdMicros: number, createdAtIso: string) =>
    prisma.aiUsage.create({
      data: {
        purpose: 'TURN',
        model: MODEL,
        inputTokens: 0,
        outputTokens: 0,
        costUsdMicros: BigInt(costUsdMicros),
        createdAt: new Date(createdAtIso),
        userId: null,
        sessionId: null,
      },
    });

  /** Chèn số buổi của một ngày (giờ VN, 'YYYY-MM-DD'). */
  const addSessions = (day: string, count: number) =>
    prisma.practiceDailyUsage.create({ data: { userId, day: new Date(`${day}T00:00:00.000Z`), count } });

  const rowsOf = (month: string) =>
    prisma.budgetAlert.findMany({ where: { month: new Date(`${month}T00:00:00.000Z`) } });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAIL_TRANSPORT)
      .useValue(transport)
      .overrideProvider(BUDGET_ALERT_CONFIG)
      .useValue(config)
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    alerts = mod.get(BudgetAlertService);
    mail = mod.get(MailService);
    await cleanup();
    const user = await prisma.user.create({
      data: { email: `${USER_PREFIX}${Date.now()}@test.vn`, name: 'Cảnh báo e2e', passwordHash: null },
    });
    userId = user.id;
  });

  beforeEach(() => {
    transport.sent.length = 0;
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('Tổng chi phí tháng dưới 80% trần (79%) → không gửi email, không có dòng budget_alerts', async () => {
    await addCost(790_000, '2098-02-10T05:00:00.000Z');
    // Buổi ngày cuối tháng 2: dùng để kiểm tra test 81% (tháng 3) không đếm nhầm sang.
    await addSessions('2098-02-28', 50);

    await alerts.checkAfterUsage(new Date('2098-02-15T05:00:00.000Z'));

    expect(transport.sent).toHaveLength(0);
    expect(await rowsOf('2098-02-01')).toHaveLength(0);
  });

  it('Vượt 80% (81%) → đúng 1 email tới ADMIN_ALERT_EMAIL, tiêu đề có tháng và 81%, nội dung có số buổi; dòng tháng có sent_at', async () => {
    await addCost(500_000, '2098-03-05T05:00:00.000Z');
    await addCost(310_000, '2098-03-12T05:00:00.000Z');
    await addSessions('2098-03-05', 3);
    await addSessions('2098-03-12', 4);

    await alerts.checkAfterUsage(new Date('2098-03-15T05:00:00.000Z'));

    expect(transport.sent).toHaveLength(1);
    const [msg] = transport.sent;
    expect(msg.to).toBe(ADMIN);
    expect(msg.subject).toContain('03/2098');
    expect(msg.subject).toContain('81%');
    expect(msg.text).toMatch(/Số buổi[^\n]*\b7\b/);

    const rows = await rowsOf('2098-03-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeInstanceOf(Date);
  });

  it('Gọi tiếp trong cùng tháng → không gửi thêm (kể cả service mới tạo lại, mô phỏng khởi động lại)', async () => {
    await addCost(900_000, '2098-04-05T05:00:00.000Z');
    const now = new Date('2098-04-15T05:00:00.000Z');

    await alerts.checkAfterUsage(now);
    expect(transport.sent).toHaveLength(1);

    await addCost(50_000, '2098-04-16T05:00:00.000Z');
    await alerts.checkAfterUsage(now);
    expect(transport.sent).toHaveLength(1);

    const restarted = new BudgetAlertService(prisma, mail, config);
    await restarted.checkAfterUsage(now);
    expect(transport.sent).toHaveLength(1);

    // Sau khi biết tháng đã gửi (claim trả 'sent'), tiến trình mới không truy vấn thêm lần nào trong tháng.
    const aggregate = vi.spyOn(prisma.aiUsage, 'aggregate');
    const queryRaw = vi.spyOn(prisma, '$queryRaw');
    try {
      await restarted.checkAfterUsage(now);
      expect(aggregate).not.toHaveBeenCalled();
      expect(queryRaw).not.toHaveBeenCalled();
    } finally {
      aggregate.mockRestore();
      queryRaw.mockRestore();
    }

    const rows = await rowsOf('2098-04-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeInstanceOf(Date);
  });

  it('Tháng trước đã gửi, tháng này vượt 80% → gửi cho tháng này', async () => {
    await addCost(850_000, '2098-05-10T05:00:00.000Z');
    await alerts.checkAfterUsage(new Date('2098-05-15T05:00:00.000Z'));
    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].subject).toContain('05/2098');

    await addCost(850_000, '2098-06-10T05:00:00.000Z');
    await alerts.checkAfterUsage(new Date('2098-06-15T05:00:00.000Z'));

    expect(transport.sent).toHaveLength(2);
    expect(transport.sent[1].to).toBe(ADMIN);
    expect(transport.sent[1].subject).toContain('06/2098');
    const rows = await rowsOf('2098-06-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeInstanceOf(Date);
  });

  it('Ranh giới tháng theo giờ Việt Nam: chi phí lúc 23:30 ngày cuối tháng trước (giờ VN) không tính vào tháng này; 00:30 ngày 1 (giờ VN) thì tính', async () => {
    const nowInAugust = new Date('2098-08-15T05:00:00.000Z');

    // 23:30 ngày 31/07 giờ VN = 16:30 UTC ngày 31/07 → thuộc tháng 7.
    await addCost(810_000, '2098-07-31T16:30:00.000Z');
    await alerts.checkAfterUsage(nowInAugust);
    expect(transport.sent).toHaveLength(0);
    expect(await rowsOf('2098-08-01')).toHaveLength(0);

    // 00:30 ngày 01/08 giờ VN = 17:30 UTC ngày 31/07 → thuộc tháng 8.
    await addCost(810_000, '2098-07-31T17:30:00.000Z');
    await alerts.checkAfterUsage(nowInAugust);
    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].subject).toContain('08/2098');
    expect(transport.sent[0].subject).toContain('81%');
  });

  it('Đúng 80% trần → gửi (ngưỡng là từ 80% trở lên)', async () => {
    await addCost(800_000, '2098-09-10T05:00:00.000Z');

    await alerts.checkAfterUsage(new Date('2098-09-15T05:00:00.000Z'));

    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].subject).toContain('09/2098');
    expect(transport.sent[0].subject).toContain('80%');
    const rows = await rowsOf('2098-09-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeInstanceOf(Date);
  });

  it('5 lần kiểm tra chạy cùng lúc đều thấy vượt 80% → chỉ 1 email (tiêu chí 5)', async () => {
    await addCost(900_000, '2098-10-10T05:00:00.000Z');
    const now = new Date('2098-10-15T05:00:00.000Z');
    const services = Array.from({ length: 5 }, () => new BudgetAlertService(prisma, mail, config));

    await Promise.all(services.map((s) => s.checkAfterUsage(now)));

    expect(transport.sent).toHaveLength(1);
    expect(transport.sent[0].subject).toContain('10/2098');
    const rows = await rowsOf('2098-10-01');
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeInstanceOf(Date);
  });
});

