'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CheckoutLayout } from '@/components/layout/checkout-layout';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { billingApi, type BillingMe, type PlansResponse } from '@/lib/api';
import { goToExternal } from '@/lib/navigate';
import { messageOf } from '../luyen-tap/format';
import { proEnd, vnd, vnDate } from './format';

const STEPS = [
  'Bấm “Thanh toán” để sang trang payOS có mã QR. Mã dùng được trong 15 phút.',
  'Mở app ngân hàng, quét mã. Số tiền và nội dung đã điền sẵn, bạn giữ nguyên.',
  'Chuyển xong, bạn được đưa về trang kết quả. Pro bật khi ngân hàng xác nhận, thường trong vài giây.',
];

/**
 * /goi/thanh-toan (Stitch #22, specs/trang-thanh-toan): xem lại đơn trước khi sang payOS. Đơn chỉ được tạo khi bấm "Thanh toán";
 * số tiền do backend lấy từ bảng `plans`. Không nhận số thẻ trên trang này.
 */
export function CheckoutPage() {
  return (
    <ProtectedPage
      shell={(content) => (
        <CheckoutLayout
          left={
            <Link href="/goi" className="inline-flex items-center gap-1 font-label text-label-lg text-primary-text hover:underline">
              <Icon name="arrow_back" className="text-title-md" />
              Quay lại gói dịch vụ
            </Link>
          }
          right={
            <span className="inline-flex items-center gap-1 whitespace-nowrap font-label text-label-sm text-on-surface-variant">
              <Icon name="lock" className="text-title-md text-success" />
              Thanh toán qua payOS
            </span>
          }
        >
          {content}
        </CheckoutLayout>
      )}
    >
      {(s) => <View session={s} />}
    </ProtectedPage>
  );
}

function View({ session }: { session: AppSession }) {
  const [data, setData] = useState<{ plans: PlansResponse; me: BillingMe; now: Date } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  // Khóa tức thì: `paying` chỉ có tác dụng sau khi React vẽ lại, hai cú bấm sát nhau vẫn lọt.
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([billingApi.plans(), billingApi.me(session.token)])
      .then(([plans, me]) => !cancelled && setData({ plans, me, now: new Date() }))
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  // Bấm Back từ payOS: trình duyệt dựng lại nguyên trang cũ, nút vẫn đang khóa. Mở lại để bấm được.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      busy.current = false;
      setPaying(false);
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  const plan = data?.plans.plans.find((p) => p.priceVnd > 0);

  async function pay() {
    if (!plan || busy.current) return;
    busy.current = true;
    setPaying(true);
    setError(null);
    try {
      const order = await billingApi.createOrder(session.token, plan.code);
      goToExternal(order.checkoutUrl);
    } catch (err) {
      setError(messageOf(err));
      busy.current = false;
      setPaying(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Thanh toán gói Pro</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Xem lại đơn trước khi thanh toán cho tài khoản <strong className="break-words font-label text-on-surface">{session.user.email}</strong>.
        </p>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      {!data && !error && <Skeleton className="h-72" />}
      {data && !plan && <Alert tone="info">Hiện chưa có gói trả phí nào.</Alert>}
      {data && plan && (
        <div className="grid items-start gap-gutter-lg md:grid-cols-5">
          <Card aria-labelledby="phuong-thuc" className="flex flex-col gap-gutter-md p-gutter-lg md:col-span-3">
            <h2 id="phuong-thuc" className="font-headline text-headline-md text-on-surface">
              Phương thức thanh toán
            </h2>
            <div className="flex items-center gap-gutter-sm rounded-md border-2 border-primary bg-primary-container p-gutter-md text-on-primary-container">
              <Icon name="qr_code_2" className="text-headline-md" />
              <div className="flex-1">
                <p className="font-title text-title-md">Chuyển khoản QR</p>
                <p className="font-body text-body-sm">Dùng app của ngân hàng bất kỳ có hỗ trợ VietQR.</p>
              </div>
              <Icon name="check_circle" filled className="text-title-lg text-primary" />
            </div>
            <ol className="flex flex-col gap-gutter-sm">
              {STEPS.map((step, i) => (
                <li key={step} className="flex items-start gap-gutter-sm font-body text-body-md text-on-surface">
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-container-low font-label text-label-sm text-on-surface-variant"
                  >
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="font-body text-body-sm text-on-surface-variant">Chúng tôi không hỏi và không lưu số thẻ hay mật khẩu ngân hàng của bạn.</p>
          </Card>

          <Card aria-labelledby="tom-tat" className="flex flex-col gap-gutter-md p-gutter-lg md:col-span-2">
            <h2 id="tom-tat" className="font-headline text-headline-md text-on-surface">
              Tóm tắt đơn hàng
            </h2>
            <div className="flex items-start justify-between gap-gutter-sm rounded-md border border-outline bg-primary-container p-gutter-md text-on-primary-container">
              <div>
                <p className="font-title text-title-md">{plan.name}</p>
                <p className="font-body text-body-sm">Mua một lần · Không tự gia hạn</p>
              </div>
              <Badge tone="accent">{`${plan.days} ngày`}</Badge>
            </div>
            <dl className="flex flex-col gap-2 border-y border-outline py-gutter-sm font-body text-body-md">
              <Line label="Giá gói" value={vnd(plan.priceVnd)} />
              <Line label="Pro dùng đến" value={vnDate(proEnd(data.me.proUntil, plan.days, data.now))} />
            </dl>
            {data.me.proUntil && (
              <p className="font-body text-body-sm text-on-surface-variant">Bạn đang có Pro: số ngày mới được cộng vào hạn hiện tại.</p>
            )}
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <span className="font-title text-title-md text-on-surface">Tổng thanh toán</span>
              <span className="font-headline text-headline-lg text-on-surface">{vnd(plan.priceVnd)}</span>
            </div>
            {!data.plans.purchasable && <Alert tone="info">Chưa mở bán gói Pro. Bạn vẫn luyện được với gói miễn phí.</Alert>}
            <Button size="lg" fullWidth loading={paying} disabled={!data.plans.purchasable} onClick={() => void pay()}>
              {!paying && <Icon name="lock" className="text-title-md" />}
              Thanh toán
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-gutter-sm">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="font-mono text-mono-md text-on-surface">{value}</dd>
    </div>
  );
}
