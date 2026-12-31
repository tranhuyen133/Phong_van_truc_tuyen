import type { BillingMe, OrderStatus, PlansResponse } from '@/lib/api';

export const me = { id: 'u1', email: 'lan@devmail.vn', name: 'Trần Lan', role: 'JOB_SEEKER' as const, emailVerified: true };

export const plans = (over: Partial<PlansResponse> = {}): PlansResponse => ({
  purchasable: true,
  plans: [
    { code: 'FREE', name: 'Miễn phí', priceVnd: 0, days: 0, dailyLimit: 3, cvAiDaily: 2, cvRewriteDaily: 10 },
    { code: 'PRO_30', name: 'Pro 30 ngày', priceVnd: 99000, days: 30, dailyLimit: 10, cvAiDaily: 10, cvRewriteDaily: 50 },
  ],
  ...over,
});

export const freeMe = (over: Partial<BillingMe> = {}): BillingMe => ({ plan: 'FREE', proUntil: null, orders: [], ...over });

/** 2026-12-20 15:00 giờ VN. */
export const PRO_UNTIL = '2026-12-20T08:00:00.000Z';

export const proMe = (over: Partial<BillingMe> = {}): BillingMe => ({
  plan: 'PRO_30',
  proUntil: PRO_UNTIL,
  orders: [
    {
      orderCode: 1765800000123,
      planCode: 'PRO_30',
      amountVnd: 99000,
      status: 'PAID',
      paidAt: '2026-11-20T08:00:00.000Z',
      createdAt: '2026-11-20T07:59:00.000Z',
    },
    {
      orderCode: 1765800000456,
      planCode: 'PRO_30',
      amountVnd: 99000,
      status: 'CANCELLED',
      paidAt: null,
      createdAt: '2026-11-19T07:00:00.000Z',
    },
  ],
  ...over,
});

export const orderStatus = (over: Partial<OrderStatus> = {}): OrderStatus => ({
  orderCode: 123,
  planCode: 'PRO_30',
  amountVnd: 99000,
  status: 'PENDING',
  paidAt: null,
  proUntil: null,
  ...over,
});
