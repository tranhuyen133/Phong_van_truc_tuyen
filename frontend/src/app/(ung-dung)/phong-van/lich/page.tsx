import type { Metadata } from 'next';
import { SchedulePage } from '@/features/phong-van/schedule-page';

export const metadata: Metadata = { title: 'Lịch hôm nay' };

export default function Page() {
  return <SchedulePage />;
}
