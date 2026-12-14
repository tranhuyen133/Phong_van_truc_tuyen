import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FeedbackView } from '@/features/luyen-tap/feedback-view';

export const metadata: Metadata = { title: 'Nhận xét buổi luyện — InterviewHub' };

export default function Page() {
  // Route động: hook đọc URL (useParams, usePathname) phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <FeedbackView />
    </Suspense>
  );
}
