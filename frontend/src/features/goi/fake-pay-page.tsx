'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { billingApi, type OrderStatus } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { vnd } from './format';

/**
 * /goi/thanh-toan-gia?ma=<mã> — chỉ dùng khi phát triển (backend chưa có khóa payOS, dùng nhà cung cấp giả): thay cho trang QR
 * của payOS để đi hết luồng mua. Production không có đường mô phỏng ở backend nên nút "trả" trả 404.
 */
export function FakePayPage() {
  return <ProtectedPage>{(s) => <View session={s} />}</ProtectedPage>;
}

function View({ session }: { session: AppSession }) {
  const router = useRouter();
  const code = useSearchParams().get('ma') ?? '';
  const [order, setOrder] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    billingApi
      .order(session.token, code)
      .then((o) => !cancelled && setOrder(o))
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token, code]);

  async function pay() {
    setPaying(true);
    try {
      await billingApi.fakePay(session.token, code);
      router.push(`/goi/ket-qua?ma=${code}`);
    } catch (err) {
      setError(messageOf(err));
      setPaying(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-gutter-lg">
      <h1 className="font-headline text-headline-lg text-on-surface">Thanh toán</h1>
      <Alert tone="warning">Trang thanh toán giả, chỉ dùng khi phát triển. Không có tiền thật nào được chuyển.</Alert>
      {error && <Alert tone="error">{error}</Alert>}
      <Card className="flex flex-col gap-gutter-md p-gutter-lg">
        <p className="font-body text-body-md text-on-surface-variant">Mã đơn {code}</p>
        {order && <p className="font-headline text-headline-md text-on-surface">{vnd(order.amountVnd)}</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" onClick={() => void pay()} loading={paying} disabled={!order}>
            Thanh toán thành công
          </Button>
          <Button size="lg" variant="secondary" onClick={() => router.push(`/goi/ket-qua?ma=${code}&huy=1`)}>
            Hủy thanh toán
          </Button>
        </div>
      </Card>
    </div>
  );
}
