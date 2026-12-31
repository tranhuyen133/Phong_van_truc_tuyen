import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SetupForm } from '@/features/luyen-tap/setup-form';

export const metadata: Metadata = { title: 'Thiết lập buổi luyện' };

export default function Page() {
  // Đọc `?viTri=` (thẻ gợi ý ở trang chủ) nên phải nằm trong Suspense.
  return (
    <Suspense>
      <SetupForm />
    </Suspense>
  );
}
