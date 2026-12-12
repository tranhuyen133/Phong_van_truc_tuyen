import type { Metadata } from 'next';
import { PrivacyPage } from '@/features/gioi-thieu/privacy-page';

export const metadata: Metadata = {
  title: 'Chính sách dữ liệu cá nhân — InterviewHub',
  description: 'Cách InterviewHub thu thập, sử dụng, lưu và xóa dữ liệu cá nhân của bạn.',
};

export default function Page() {
  return <PrivacyPage />;
}
