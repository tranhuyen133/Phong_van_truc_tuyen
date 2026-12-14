import type { Metadata } from 'next';
import { SetupForm } from '@/features/luyen-tap/setup-form';

export const metadata: Metadata = { title: 'Thiết lập buổi luyện — InterviewHub' };

export default function Page() {
  return <SetupForm />;
}
