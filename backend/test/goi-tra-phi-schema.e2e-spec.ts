import { PrismaClient } from '@prisma/client';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * Gói trả phí T1 (spec goi-tra-phi): bảng gói, đơn thanh toán, sổ cộng ngày Pro, `users.pro_until`.
 * Cần DB e2e đã migrate + seed (script test:e2e tự làm).
 */
describe('Gói trả phí: schema và seed (e2e)', () => {
  const prisma = new PrismaClient();
  const stamp = Date.now();

  afterAll(async () => {
    await prisma.paymentOrder.deleteMany({ where: { orderCode: { in: [BigInt(stamp), BigInt(stamp + 1)] } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: `goi-schema-${stamp}` } } });
    await prisma.$disconnect();
  });

  it('seed có 2 gói: FREE miễn phí và PRO_30 99.000 đ, 30 ngày, 10 buổi/ngày', async () => {
    const plans = await prisma.plan.findMany({ orderBy: { priceVnd: 'asc' } });
    expect(plans.map((p) => ({ code: p.code, priceVnd: p.priceVnd, days: p.days, dailyLimit: p.dailyLimit, active: p.active }))).toEqual([
      { code: 'FREE', priceVnd: 0, days: 0, dailyLimit: null, active: true },
      { code: 'PRO_30', priceVnd: 99000, days: 30, dailyLimit: 10, active: true },
    ]);
  });

  it('người dùng mới: pro_until null; order_code duy nhất', async () => {
    const u = await prisma.user.create({ data: { email: `goi-schema-${stamp}-a@test.vn`, name: 'A' } });
    expect(u.proUntil).toBeNull();
    await prisma.paymentOrder.create({ data: { orderCode: BigInt(stamp), userId: u.id, planCode: 'PRO_30', amountVnd: 99000 } });
    await expect(
      prisma.paymentOrder.create({ data: { orderCode: BigInt(stamp), userId: u.id, planCode: 'PRO_30', amountVnd: 99000 } }),
    ).rejects.toThrow();
  });

  it('xóa tài khoản: đơn và sổ cộng ngày còn, user_id thành null', async () => {
    const u = await prisma.user.create({ data: { email: `goi-schema-${stamp}-b@test.vn`, name: 'B' } });
    const order = await prisma.paymentOrder.create({
      data: { orderCode: BigInt(stamp + 1), userId: u.id, planCode: 'PRO_30', amountVnd: 99000, status: 'PAID', paidAt: new Date() },
    });
    const grant = await prisma.proGrant.create({ data: { userId: u.id, days: 30, source: 'ORDER', orderId: order.id } });
    expect(order.status).toBe('PAID');

    await prisma.user.delete({ where: { id: u.id } });

    expect((await prisma.paymentOrder.findUniqueOrThrow({ where: { id: order.id } })).userId).toBeNull();
    const g = await prisma.proGrant.findUniqueOrThrow({ where: { id: grant.id } });
    expect(g.userId).toBeNull();
    await prisma.proGrant.delete({ where: { id: grant.id } });
  });
});
