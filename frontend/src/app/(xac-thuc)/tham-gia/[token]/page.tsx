import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthStatusLayout } from '@/components/layout/auth-status-layout';
import { JoinPage } from '@/features/phong-van/join-page';

/** Token nằm trong địa chỉ: không gửi địa chỉ này sang trang khác, không cho máy tìm kiếm lưu. */
export const metadata: Metadata = { title: 'Lời mời phỏng vấn viên', referrer: 'no-referrer', robots: { index: false } };

export default function Page() {
  // Route động: useParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <AuthStatusLayout>
      <Suspense>
        <JoinPage />
      </Suspense>
    </AuthStatusLayout>
  );
}
