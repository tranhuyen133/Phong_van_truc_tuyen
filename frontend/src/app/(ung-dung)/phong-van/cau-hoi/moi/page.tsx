import type { Metadata } from 'next';
import { InterviewerQuestionNewPage } from '@/features/phong-van/question-bank-page';

export const metadata: Metadata = { title: 'Câu hỏi mới' };

export default function Page() {
  return <InterviewerQuestionNewPage />;
}
