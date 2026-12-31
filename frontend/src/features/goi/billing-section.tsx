'use client';

import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { billingApi, type BillingMe } from '@/lib/api';
import { PAYMENT_STATUS, vnd, vnDate } from './format';

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/** Khối "Gói và thanh toán" ở trang Tài khoản (spec goi-tra-phi): gói, hạn dùng, lịch sử đơn. Lỗi tải thì ẩn (phần phụ). */
export function BillingSection({ token }: { token: string }) {
  const [me, setMe] = useState<BillingMe | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    billingApi
      .me(token)
      .then((m) => !cancelled && setMe(m))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (failed) return null;
  const pro = me?.plan === 'PRO_30';

  return (
    <Card aria-labelledby="goi-thanh-toan">
      <div className="flex items-center justify-between gap-gutter-sm border-b border-outline px-gutter-lg py-gutter-md">
        <h2 id="goi-thanh-toan" className="font-title text-title-md text-on-surface">
          Gói và thanh toán
        </h2>
        <Link href="/goi" className={`${LINK} border border-outline-strong text-on-surface`}>
          {pro ? 'Gia hạn' : 'Xem gói Pro'}
        </Link>
      </div>
      <div className="flex flex-col gap-gutter-md p-gutter-lg">
        {!me ? (
          <Skeleton className="h-16" />
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-2 font-body text-body-md text-on-surface">
              <span>Gói hiện tại:</span>
              <Badge tone={pro ? 'primary' : 'neutral'}>{pro ? 'Pro 30 ngày' : 'Miễn phí'}</Badge>
              {pro && me.proUntil && <span className="text-on-surface-variant">Pro đến {vnDate(me.proUntil)}</span>}
            </p>
            {me.orders.length === 0 ? (
              <EmptyState icon="receipt_long" inline>
                Chưa có thanh toán nào.
              </EmptyState>
            ) : (
              <div className="overflow-x-auto">
                <table aria-label="Lịch sử thanh toán" className="w-full text-left font-body text-body-sm">
                  <thead className="text-on-surface-variant">
                    <tr>
                      <th className="hidden py-2 pr-4 font-label sm:table-cell">Mã đơn</th>
                      <th className="py-2 pr-3 font-label">Ngày</th>
                      <th className="py-2 pr-3 font-label">Số tiền</th>
                      <th className="py-2 font-label">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {me.orders.map((o) => (
                      <tr key={o.orderCode} className="border-t border-outline">
                        <td className="hidden py-2 pr-4 font-mono text-mono-md sm:table-cell">{o.orderCode}</td>
                        <td className="py-2 pr-3">
                          {vnDate(o.paidAt ?? o.createdAt)}
                          {/* Điện thoại: không đủ chỗ cho cột mã đơn, ghi mã dưới ngày. */}
                          <span className="block text-on-surface-variant sm:hidden">Mã {o.orderCode}</span>
                        </td>
                        <td className="py-2 pr-3 whitespace-nowrap">{vnd(o.amountVnd)}</td>
                        <td className="py-2">
                          <Badge tone={PAYMENT_STATUS[o.status].tone}>{PAYMENT_STATUS[o.status].label}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
