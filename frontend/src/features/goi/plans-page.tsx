'use client';

import { useEffect, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { billingApi, type BillingMe, type Plan, type PlansResponse } from '@/lib/api';
import { goToExternal } from '@/lib/navigate';
import { messageOf } from '../luyen-tap/format';
import { vnd, vnDate } from './format';

/** /goi — spec goi-tra-phi: so sánh gói, gói đang dùng, mua/gia hạn Pro qua payOS. Không có màn Stitch: dựng theo hệ thống thiết kế. */
export function PlansPage() {
  return <ProtectedPage>{(s) => <View session={s} />}</ProtectedPage>;
}

function View({ session }: { session: AppSession }) {
  const [data, setData] = useState<{ plans: PlansResponse; me: BillingMe } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([billingApi.plans(), billingApi.me(session.token)])
      .then(([plans, me]) => !cancelled && setData({ plans, me }))
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  async function buy(plan: Plan) {
    setBuying(true);
    setError(null);
    try {
      const order = await billingApi.createOrder(session.token, plan.code);
      goToExternal(order.checkoutUrl);
    } catch (err) {
      setError(messageOf(err));
      setBuying(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Gói luyện tập</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Luyện miễn phí mỗi ngày, hoặc mua Pro 30 ngày để luyện nhiều hơn. Thanh toán bằng chuyển khoản QR qua payOS.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!data ? (
        !error && (
          <div className="grid gap-gutter-lg md:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        )
      ) : (
        <>
          {!data.plans.purchasable && <Alert tone="info">Chưa mở bán gói Pro. Bạn vẫn luyện được với gói miễn phí.</Alert>}
          <div className="grid gap-gutter-lg md:grid-cols-2">
            {data.plans.plans.map((plan) => (
              <PlanCard
                key={plan.code}
                plan={plan}
                me={data.me}
                purchasable={data.plans.purchasable}
                buying={buying}
                onBuy={() => void buy(plan)}
              />
            ))}
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            Gói Pro không tự gia hạn và không trừ tiền định kỳ. Hết hạn, bạn tự về gói miễn phí; buổi cũ và nhận xét giữ nguyên.
          </p>
        </>
      )}
    </div>
  );
}

function PlanCard({
  plan,
  me,
  purchasable,
  buying,
  onBuy,
}: {
  plan: Plan;
  me: BillingMe;
  purchasable: boolean;
  buying: boolean;
  onBuy: () => void;
}) {
  const current = me.plan === plan.code;
  const paid = plan.priceVnd > 0;
  const titleId = `goi-${plan.code}`;
  return (
    <Card aria-labelledby={titleId} className={current ? 'flex flex-col border-primary' : 'flex flex-col'}>
      <div className="flex items-start justify-between gap-gutter-sm border-b border-outline px-gutter-lg py-gutter-md">
        <h2 id={titleId} className="font-title text-title-lg text-on-surface">
          {plan.name}
        </h2>
        {current && <Badge tone="primary">Đang dùng</Badge>}
      </div>
      <div className="flex flex-1 flex-col gap-gutter-md p-gutter-lg">
        <p className="flex items-baseline gap-2">
          <span className="font-headline text-headline-md text-on-surface">{vnd(plan.priceVnd)}</span>
          {paid && <span className="font-body text-body-sm text-on-surface-variant">/ {plan.days} ngày</span>}
        </p>
        <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface">
          <Feature>{`${plan.dailyLimit} buổi mỗi ngày`}</Feature>
          <Feature>Hỏi đáp và vòng code, nhận xét thang 1–4</Feature>
          {paid && <Feature>Không tự gia hạn, không trừ tiền định kỳ</Feature>}
        </ul>
        {paid && current && me.proUntil && (
          <p className="font-label text-label-lg text-primary-text">Pro đến {vnDate(me.proUntil)}</p>
        )}
        {paid && (
          <div className="mt-auto flex flex-col gap-2">
            <Button size="lg" fullWidth onClick={onBuy} loading={buying} disabled={!purchasable}>
              {current ? `Gia hạn thêm ${plan.days} ngày` : `Mua ${plan.name}`}
            </Button>
            {current && (
              <p className="font-body text-body-sm text-on-surface-variant">Số ngày mua thêm được cộng vào hạn hiện tại.</p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

function Feature({ children }: { children: string }) {
  return (
    <li className="flex items-start gap-2">
      <Icon name="check_circle" className="text-title-md text-success" />
      <span>{children}</span>
    </li>
  );
}
