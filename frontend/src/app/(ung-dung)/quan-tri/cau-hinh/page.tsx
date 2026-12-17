import type { Metadata } from 'next';
import { TrackListPage } from '@/features/quan-tri/track-config-page';

export const metadata: Metadata = { title: 'Cấu hình vị trí' };

export default function Page() {
  return <TrackListPage />;
}
