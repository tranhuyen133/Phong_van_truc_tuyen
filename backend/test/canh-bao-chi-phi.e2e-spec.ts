import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUDGET_ALERT_CONFIG, BudgetAlertService, type BudgetAlertConfig } from '../src/ai/budget-alert.service.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// FR-23 (T1): giành quyền gửi cảnh báo 80% trần chi phí AI, mỗi tháng tối đa một email.
// Chỉ dùng các tháng năm 2099 để không đụng dữ liệu thật; cần Postgres đã migrate.
describe('Cảnh báo chi phí: giành quyền gửi theo tháng (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let alerts: BudgetAlertService;
  let alertConfig: BudgetAlertConfig;

  const spent = 16_200_000n; // 16,20 USD
  const budget = 20_000_000n; // 20,00 USD
  const testMonthsFrom = new Date('2099-01-01T00:00:00.000Z');

  const cleanup = () => prisma.budgetAlert.deleteMany({ where: { month: { gte: testMonthsFrom } } });
  const asDate = (month: string) => new Date(`${month}T00:00:00.000Z`);
  const rowsOf = (month: string) => prisma.budgetAlert.findMany({ where: { month: asDate(month) } });

  /** Lùi claimed_at theo đồng hồ Postgres (giả lập lần giành đã cũ). */
  const ageClaim = (month: string, minutes: number) =>
    prisma.$executeRaw`UPDATE budget_alerts SET claimed_at = now() - ${`${minutes} minutes`}::interval WHERE month = ${month}::date`;

  /** claimed_at có nằm trong 1 phút gần đây so với now() của Postgres không. */
  async function claimedRecently(month: string): Promise<boolean> {
    const rows = await prisma.$queryRaw<{ recent: boolean }[]>`
      SELECT claimed_at > now() - interval '1 minute' AS recent FROM budget_alerts WHERE month = ${month}::date`;
    return rows.length === 1 && rows[0].recent;
  }

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = mod.get(PrismaService);
    alerts = mod.get(BudgetAlertService);
    alertConfig = mod.get<BudgetAlertConfig>(BUDGET_ALERT_CONFIG);
    await cleanup();
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('giành lần đầu: trả claimed, có đúng 1 dòng của tháng, sent_at null, claimed_at có giá trị, lưu đúng số đã dùng và trần', async () => {
    const month = '2099-01-01';

    expect(await alerts.claim(month, spent, budget)).toBe('claimed');

    const rows = await rowsOf(month);
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeNull();
    expect(rows[0].claimedAt).toBeInstanceOf(Date);
    expect(rows[0].spentUsdMicros).toBe(spent);
    expect(rows[0].budgetUsdMicros).toBe(budget);
    expect(await claimedRecently(month)).toBe(true);
  });

  it('giành lần hai ngay sau đó (chưa gửi xong, chưa quá 5 phút): trả busy', async () => {
    const month = '2099-02-01';

    expect(await alerts.claim(month, spent, budget)).toBe('claimed');
    expect(await alerts.claim(month, spent, budget)).toBe('busy');
    expect(await rowsOf(month)).toHaveLength(1);
  });

  it('đã gửi xong (markSent): sent_at có giá trị; giành lại trả sent, kể cả khi claimed_at đã quá 6 phút', async () => {
    const month = '2099-03-01';

    expect(await alerts.claim(month, spent, budget)).toBe('claimed');
    await alerts.markSent(month);

    const [row] = await rowsOf(month);
    expect(row.sentAt).toBeInstanceOf(Date);

    expect(await alerts.claim(month, spent, budget)).toBe('sent');
    await ageClaim(month, 6);
    expect(await alerts.claim(month, spent, budget)).toBe('sent');
  });

  it('đã giành nhưng chưa gửi xong, claimed_at quá 5 phút (lùi 6 phút): giành lại được và claimed_at được cập nhật mới', async () => {
    const month = '2099-04-01';

    expect(await alerts.claim(month, spent, budget)).toBe('claimed');
    await ageClaim(month, 6);
    expect(await claimedRecently(month)).toBe(false);

    expect(await alerts.claim(month, spent, budget)).toBe('claimed');

    expect(await claimedRecently(month)).toBe(true);
    const rows = await rowsOf(month);
    expect(rows).toHaveLength(1);
    expect(rows[0].sentAt).toBeNull();
  });

  it('đã giành, chưa gửi xong, claimed_at chưa quá 5 phút (lùi 4 phút): trả busy', async () => {
    const month = '2099-05-01';

    expect(await alerts.claim(month, spent, budget)).toBe('claimed');
    await ageClaim(month, 4);

    expect(await alerts.claim(month, spent, budget)).toBe('busy');
  });

  it('5 lần giành chạy đồng thời cho cùng một tháng chưa có dòng: đúng 1 lần claimed, 4 lần busy', async () => {
    const month = '2099-06-01';

    const results = await Promise.all(Array.from({ length: 5 }, () => alerts.claim(month, spent, budget)));

    expect(results.filter((r) => r === 'claimed')).toHaveLength(1);
    expect(results.filter((r) => r === 'busy')).toHaveLength(4);
    expect(await rowsOf(month)).toHaveLength(1);
  });

  it('hai tháng khác nhau độc lập: giành tháng A không chặn tháng B', async () => {
    const monthA = '2099-07-01';
    const monthB = '2099-08-01';

    expect(await alerts.claim(monthA, spent, budget)).toBe('claimed');
    expect(await alerts.claim(monthB, spent, budget)).toBe('claimed');

    expect(await rowsOf(monthA)).toHaveLength(1);
    expect(await rowsOf(monthB)).toHaveLength(1);
  });

  describe('sau review: khóa tháng, markSent, kiểu cột', () => {
    it('claim và markSent từ chối tháng sai dạng (phải là YYYY-MM-01), không ghi gì vào DB', async () => {
      await expect(alerts.claim('2099-09-15', spent, budget)).rejects.toThrow(/YYYY-MM-01/);
      await expect(alerts.claim('2099-09', spent, budget)).rejects.toThrow(/YYYY-MM-01/);
      await expect(alerts.claim('2099-11-30', spent, budget)).rejects.toThrow(/YYYY-MM-01/);
      await expect(alerts.markSent('2099-09-15')).rejects.toThrow(/YYYY-MM-01/);
      expect(await prisma.budgetAlert.count({ where: { month: { gte: asDate('2099-09-01'), lt: asDate('2099-10-01') } } })).toBe(0);
      expect(await prisma.budgetAlert.count({ where: { month: asDate('2099-11-30') } })).toBe(0);
    });

    it('markSent trả false khi tháng chưa có dòng, true khi đánh dấu được', async () => {
      expect(await alerts.markSent('2099-10-01')).toBe(false);
      expect(await rowsOf('2099-10-01')).toHaveLength(0);
      expect(await alerts.claim('2099-10-01', spent, budget)).toBe('claimed');
      expect(await alerts.markSent('2099-10-01')).toBe(true);
    });

    it('claimed_at và sent_at là timestamptz (đọc qua Prisma không lệch theo múi giờ của phiên Postgres)', async () => {
      const cols = await prisma.$queryRaw<{ column_name: string; data_type: string }[]>`
        SELECT column_name, data_type FROM information_schema.columns
        WHERE table_name = 'budget_alerts' AND column_name IN ('claimed_at', 'sent_at') ORDER BY column_name`;
      expect(cols).toEqual([
        { column_name: 'claimed_at', data_type: 'timestamp with time zone' },
        { column_name: 'sent_at', data_type: 'timestamp with time zone' },
      ]);
    });
  });

  it('e2e không gửi cảnh báo thật: ADMIN_ALERT_EMAIL bị để trống trong cấu hình test (vitest.config.e2e.ts)', () => {
    expect(alertConfig.adminEmail).toBeNull();
  });
});
