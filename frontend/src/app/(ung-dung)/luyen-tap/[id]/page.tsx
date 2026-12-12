import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PracticeRoom } from '@/features/luyen-tap/practice-room';

export const metadata: Metadata = { title: 'Phòng luyện — InterviewHub' };

export default function Page() {
  // Route động: hook đọc URL (useParams, usePathname) phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <PracticeRoom />
    </Suspense>
  );
}
