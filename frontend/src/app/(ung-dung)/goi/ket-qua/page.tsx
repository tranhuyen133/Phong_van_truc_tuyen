import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResultPage } from '@/features/goi/result-page';

export const metadata: Metadata = { title: 'Kết quả thanh toán' };

export default function Page() {
  // useSearchParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <ResultPage />
    </Suspense>
  );
}
