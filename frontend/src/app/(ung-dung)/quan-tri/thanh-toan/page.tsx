import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BillingAdminPage } from '@/features/quan-tri/billing-admin-page';

export const metadata: Metadata = { title: 'Thanh toán' };

export default function Page() {
  // useSearchParams (?thang=) phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <BillingAdminPage />
    </Suspense>
  );
}
