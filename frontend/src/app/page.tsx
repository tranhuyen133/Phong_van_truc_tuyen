import type { Metadata } from 'next';
import { LandingPage } from '@/features/gioi-thieu/landing-page';
import { TEN_SAN_PHAM } from '@/lib/ten-san-pham';

// Trang này cùng segment với root layout nên title.template không áp dụng: ghi tiêu đề đầy đủ.
export const metadata: Metadata = {
  title: `${TEN_SAN_PHAM} cho người tìm việc`,
  description:
    'Luyện phỏng vấn với AI: hỏi và hỏi tiếp như người thật, chấm từng tiêu chí thang 1–4 có lý do, 3 buổi miễn phí mỗi ngày.',
  openGraph: {
    title: TEN_SAN_PHAM,
    description: 'AI hỏi, hỏi tiếp và chấm thang 1–4 có lý do. 3 buổi miễn phí mỗi ngày.',
    locale: 'vi_VN',
    type: 'website',
  },
};

export default function Page() {
  return <LandingPage />;
}
