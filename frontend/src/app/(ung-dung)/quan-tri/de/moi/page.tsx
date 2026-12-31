import type { Metadata } from 'next';
import { QuestionNewPage } from '@/features/quan-tri/question-bank-page';

export const metadata: Metadata = { title: 'Đề mới' };

export default function Page() {
  return <QuestionNewPage />;
}
