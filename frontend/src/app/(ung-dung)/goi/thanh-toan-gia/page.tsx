import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FakePayPage } from '@/features/goi/fake-pay-page';

export const metadata: Metadata = { title: 'Thanh toán (giả)', robots: { index: false } };

export default function Page() {
  return (
    <Suspense>
      <FakePayPage />
    </Suspense>
  );
}
