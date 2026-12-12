import type { Metadata } from 'next';
import { HomePage } from '@/features/luyen-tap/home-page';

export const metadata: Metadata = { title: 'Trang chủ — InterviewHub' };

export default function Page() {
  return <HomePage />;
}
