import type { AdminOrder, AdminOrdersReport } from '@/lib/api';

export const admin = { id: '9', email: 'admin@demo.vn', name: 'Quản trị', role: 'ADMIN' as const, emailVerified: true };

export const order = (over: Partial<AdminOrder> = {}): AdminOrder => ({
  orderCode: 1765800000123,
  planCode: 'PRO_30',
  amountVnd: 99000,
  status: 'PAID',
  createdAt: '2026-12-10T03:00:00.000Z',
  paidAt: '2026-12-10T03:01:00.000Z',
  ...over,
});

export const ordersReport = (over: Partial<AdminOrdersReport> = {}): AdminOrdersReport => ({
  month: '2026-12',
  revenueVnd: 198000,
  paidCount: 2,
  orders: [
    order(),
    order({ orderCode: 1765800000456, createdAt: '2026-12-08T03:00:00.000Z', paidAt: '2026-12-08T03:02:00.000Z' }),
    order({ orderCode: 1765800000789, status: 'PENDING', paidAt: null, createdAt: '2026-12-07T03:00:00.000Z' }),
    order({ orderCode: 1765800000999, status: 'CANCELLED', paidAt: null, createdAt: '2026-12-06T03:00:00.000Z' }),
  ],
  ...over,
});
