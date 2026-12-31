import type { Metadata } from 'next';
import { QuestionListPage } from '@/features/quan-tri/question-bank-page';

export const metadata: Metadata = { title: 'Đề vòng code' };

export default function Page() {
  return <QuestionListPage />;
}
