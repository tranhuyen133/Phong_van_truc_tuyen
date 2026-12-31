import type { Metadata } from 'next';
import { TwoFactorSetupPage } from '@/features/tai-khoan/two-factor-setup';

export const metadata: Metadata = { title: 'Bật xác thực 2 lớp' };

export default function Page() {
  return <TwoFactorSetupPage />;
}
