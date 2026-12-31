'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckoutLayout } from '@/components/layout/checkout-layout';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { billingApi, type OrderStatus } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { vnd, vnDate } from './format';

const POLL_MS = 2000;
/** Spec goi-tra-phi: hỏi lại trạng thái tối đa 60 giây. */
const POLL_LIMIT_MS = 60_000;
const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/**
 * /goi/ket-qua?ma=<mã>[&huy=1] — payOS chuyển người dùng về đây. Trang KHÔNG tự bật Pro: chỉ đọc trạng thái đơn mà backend
 * cập nhật khi nhận webhook. huy=1 (người dùng hủy ở trang payOS) → hủy đơn.
 */
export function ResultPage() {
  return (
    <ProtectedPage
      shell={(content, user) => (
        <CheckoutLayout
          center
          right={
            user && (
              <div className="hidden min-w-0 text-right sm:block">
                <p className="truncate font-label text-label-lg text-on-surface">{user.name}</p>
                <p className="font-body text-body-sm text-on-surface-variant">{user.email}</p>
              </div>
            )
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

type State =
  | { kind: 'loading' }
  | { kind: 'order'; order: OrderStatus; timedOut: boolean }
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string };

function View({ session }: { session: AppSession }) {
  const params = useSearchParams();
  const code = params.get('ma') ?? '';
  const cancel = params.get('huy') === '1';
  const valid = /^\d+$/.test(code);
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    if (!valid) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const started = Date.now();

    if (cancel) {
      billingApi
        .cancel(session.token, code)
        .then((o) => !stopped && setState(o.status === 'CANCELLED' ? { kind: 'cancelled' } : { kind: 'order', order: o, timedOut: false }))
        .catch((err: unknown) => !stopped && setState({ kind: 'error', message: messageOf(err) }));
      return () => {
        stopped = true;
      };
    }

    const poll = () => {
      billingApi
        .order(session.token, code)
        .then((o) => {
          if (stopped) return;
          const waiting = o.status === 'PENDING';
          const timedOut = waiting && Date.now() - started >= POLL_LIMIT_MS;
          setState({ kind: 'order', order: o, timedOut });
          if (waiting && !timedOut) timer = setTimeout(poll, POLL_MS);
        })
        .catch((err: unknown) => !stopped && setState({ kind: 'error', message: messageOf(err) }));
    };
    poll();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [session.token, code, cancel, valid]);

  const paid = valid && state.kind === 'order' && state.order.status === 'PAID';
  return (
    <div className="mx-auto w-full max-w-xl">
      <Card className="flex flex-col items-center gap-gutter-md p-gutter-lg text-center sm:p-gutter-xl">
        {paid && (
          <span className="flex size-14 items-center justify-center rounded-full bg-success-container text-on-success-container">
            <Icon name="check_circle" filled className="text-headline-lg" />
          </span>
        )}
        <h1 className="font-headline text-headline-lg text-on-surface">{paid ? 'Thanh toán thành công' : 'Kết quả thanh toán'}</h1>
        <Body state={valid ? state : { kind: 'error', message: 'Không tìm thấy đơn.' }} code={code} />
      </Card>
    </div>
  );
}

function Body({ state, code }: { state: State; code: string }) {
  const back = (
    <Link href="/goi" className={`${LINK} border border-outline-strong text-on-surface`}>
      Về trang Gói
    </Link>
  );
  if (state.kind === 'loading') return <Waiting />;
  if (state.kind === 'error') return <Alert tone="error">{state.message}</Alert>;
  if (state.kind === 'cancelled') {
    return (
      <>
        <Icon name="cancel" className="text-display-lg text-on-surface-variant" />
        <p className="font-body text-body-lg text-on-surface">Bạn đã hủy thanh toán. Chưa có khoản tiền nào bị trừ cho đơn này.</p>
        {back}
      </>
    );
  }
  const { order, timedOut } = state;
  switch (order.status) {
    case 'PAID':
      return (
        <>
          <p className="font-title text-title-md text-on-surface">
            {order.proUntil ? `Đã kích hoạt Pro đến ${vnDate(order.proUntil)}` : 'Đã nhận thanh toán.'}
          </p>
          <p className="font-body text-body-md text-on-surface-variant">Email xác nhận đã được gửi tới hộp thư của bạn.</p>
          {/* Chi tiết giao dịch (Stitch #23). */}
          <ul
            aria-label="Chi tiết thanh toán"
            className="w-full divide-y divide-outline rounded-md border border-outline bg-surface-container-low px-gutter-md text-left font-body text-body-sm"
          >
            <Detail label="Mã đơn" value={code} mono />
            <Detail label="Gói" value={PLAN_LABEL[order.planCode] ?? order.planCode} />
            <Detail label="Số tiền" value={vnd(order.amountVnd)} />
            <Detail label="Phương thức" value="Chuyển khoản QR (payOS)" />
            {order.proUntil && <Detail label="Pro đến" value={vnDate(order.proUntil)} />}
          </ul>
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <Link href="/luyen-tap/thiet-lap" className={`${LINK} bg-primary sm:flex-1 text-on-primary`}>
              <Icon name="mic" className="text-title-md" />
              Bắt đầu buổi luyện mới
            </Link>
            <Link href="/trang-chu" className={`${LINK} border border-outline text-on-surface`}>
              Về trang chủ
            </Link>
          </div>
        </>
      );
    case 'PENDING':
      return timedOut ? (
        <>
          <Icon name="schedule" className="text-display-lg text-accent" />
          <p className="font-body text-body-lg text-on-surface">
            Chưa nhận được xác nhận từ ngân hàng. Nếu tiền đã bị trừ, gói Pro sẽ tự bật trong vài phút; cần hỗ trợ, gửi mã đơn{' '}
            <strong>{code}</strong>.
          </p>
          {back}
        </>
      ) : (
        <Waiting />
      );
    case 'AMOUNT_MISMATCH':
      return (
        <>
          <Icon name="error" className="text-display-lg text-error" />
          <p className="font-body text-body-lg text-on-surface">
            Số tiền chuyển không khớp với giá gói nên chưa bật Pro. Chúng tôi đã nhận thông báo và sẽ xử lý; cần hỗ trợ, gửi mã đơn{' '}
            <strong>{code}</strong>.
          </p>
          {back}
        </>
      );
    default:
      return (
        <>
          <p className="font-body text-body-lg text-on-surface">
            {order.status === 'EXPIRED' ? 'Đơn đã hết hạn thanh toán.' : 'Đơn đã hủy hoặc không tạo được link thanh toán.'} Bạn có thể tạo
            đơn mới ở trang Gói.
          </p>
          {back}
        </>
      );
  }
}

const PLAN_LABEL: Record<string, string> = { PRO_30: 'Pro 30 ngày' };

function Detail({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <li className="flex items-center justify-between gap-gutter-sm py-2">
      <span className="text-on-surface-variant">{label}</span>
      <span className={mono ? 'font-mono text-mono-md text-on-surface' : 'font-label text-on-surface'}>{value}</span>
    </li>
  );
}

function Waiting() {
  return (
    <>
      <span aria-hidden="true" className="size-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      <p role="status" className="font-body text-body-lg text-on-surface">
        Đang xác nhận thanh toán…
      </p>
    </>
  );
}
