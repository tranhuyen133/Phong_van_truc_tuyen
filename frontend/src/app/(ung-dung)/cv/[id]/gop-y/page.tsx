import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResumeFeedbackPage } from '@/features/cv/resume-feedback';

export const metadata: Metadata = { title: 'Góp ý CV' };

export default function Page() {
  // Route động: useParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <ResumeFeedbackPage />
    </Suspense>
  );
}
