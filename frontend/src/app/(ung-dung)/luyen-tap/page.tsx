import type { Metadata } from 'next';
import { SessionList } from '@/features/luyen-tap/session-list';

export const metadata: Metadata = { title: 'Luyện phỏng vấn — InterviewHub' };

export default function Page() {
  return <SessionList />;
}
