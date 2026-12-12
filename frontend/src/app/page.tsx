import type { Metadata } from 'next';
import { LandingPage } from '@/features/gioi-thieu/landing-page';

export const metadata: Metadata = {
  title: 'InterviewHub — Luyện phỏng vấn với AI cho người tìm việc',
  description:
    'Luyện phỏng vấn với AI: hỏi và hỏi tiếp như người thật, chấm từng tiêu chí thang 1–4 có lý do, 3 buổi miễn phí mỗi ngày.',
  openGraph: {
    title: 'InterviewHub — Luyện phỏng vấn với AI',
    description: 'AI hỏi, hỏi tiếp và chấm thang 1–4 có lý do. 3 buổi miễn phí mỗi ngày.',
    locale: 'vi_VN',
    type: 'website',
  },
};

export default function Page() {
  return <LandingPage />;
}
