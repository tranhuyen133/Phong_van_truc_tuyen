import type { Metadata } from 'next';
import { InterviewNewPage } from '@/features/phong-van/interview-new-page';

export const metadata: Metadata = { title: 'Tạo buổi phỏng vấn' };

export default function Page() {
  return <InterviewNewPage />;
}
