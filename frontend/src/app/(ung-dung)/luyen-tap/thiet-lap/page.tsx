import type { Metadata } from 'next';
import { SetupForm } from '@/features/luyen-tap/setup-form';

export const metadata: Metadata = { title: 'Thiết lập buổi luyện' };

export default function Page() {
  return <SetupForm />;
}
