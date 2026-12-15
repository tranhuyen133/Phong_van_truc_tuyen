import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResumeReviewPage } from '@/features/cv/resume-review';

export const metadata: Metadata = { title: 'Kiểm tra CV' };

export default function Page() {
  // Route động: useParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <ResumeReviewPage />
    </Suspense>
  );
}
