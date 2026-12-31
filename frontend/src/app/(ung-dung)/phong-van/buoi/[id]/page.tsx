import type { Metadata } from 'next';
import { Suspense } from 'react';
import { InterviewDetailPage } from '@/features/phong-van/interview-detail-page';

export const metadata: Metadata = { title: 'Chi tiết buổi phỏng vấn' };

export default function Page() {
  // Route động: useParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <InterviewDetailPage />
    </Suspense>
  );
}
