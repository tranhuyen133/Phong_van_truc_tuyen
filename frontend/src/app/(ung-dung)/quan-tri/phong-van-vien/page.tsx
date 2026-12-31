import type { Metadata } from 'next';
import { InterviewersPage } from '@/features/quan-tri/interviewers-page';

export const metadata: Metadata = { title: 'Phỏng vấn viên' };

export default function Page() {
  return <InterviewersPage />;
}
