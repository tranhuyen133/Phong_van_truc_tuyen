import type { Metadata } from 'next';
import { AccountPage } from '@/features/tai-khoan/account-page';

export const metadata: Metadata = { title: 'Tài khoản của tôi — InterviewHub' };

export default function Page() {
  return <AccountPage />;
}
