import type { Metadata } from 'next';
import { Suspense } from 'react';
import { QuestionEditPage } from '@/features/quan-tri/question-bank-page';

export const metadata: Metadata = { title: 'Soạn đề' };

export default function Page() {
  // Route động: useParams phải nằm trong Suspense khi bật cacheComponents.
  return (
    <Suspense>
      <QuestionEditPage />
    </Suspense>
  );
}
