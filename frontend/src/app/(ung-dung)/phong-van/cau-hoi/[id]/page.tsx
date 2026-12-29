import type { Metadata } from 'next';
import { Suspense } from 'react';
import { InterviewerQuestionEditPage } from '@/features/phong-van/question-bank-page';

export const metadata: Metadata = { title: 'Soạn câu hỏi' };

export default function Page() {
  // Route động: useParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <InterviewerQuestionEditPage />
    </Suspense>
  );
}
