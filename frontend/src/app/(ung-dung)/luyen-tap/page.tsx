import type { Metadata } from 'next';
import { SessionList } from '@/features/luyen-tap/session-list';

export const metadata: Metadata = { title: 'Các buổi luyện' };

export default function Page() {
  return <SessionList />;
}
