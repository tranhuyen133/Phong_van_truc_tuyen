import type { Metadata } from 'next';
import { InterviewerQuestionListPage } from '@/features/phong-van/question-bank-page';

export const metadata: Metadata = { title: 'Ngân hàng câu hỏi' };

export default function Page() {
  return <InterviewerQuestionListPage />;
}
