import type { Metadata } from 'next';
import { PrivacyPage } from '@/features/gioi-thieu/privacy-page';
import { TEN_SAN_PHAM } from '@/lib/ten-san-pham';

export const metadata: Metadata = {
  title: 'Chính sách dữ liệu cá nhân',
  description: `Cách dịch vụ ${TEN_SAN_PHAM} thu thập, sử dụng, lưu và xóa dữ liệu cá nhân của bạn.`,
};

export default function Page() {
  return <PrivacyPage />;
}
