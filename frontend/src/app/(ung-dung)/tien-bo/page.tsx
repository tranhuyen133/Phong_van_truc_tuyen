import type { Metadata } from 'next';
import { ProgressPage } from '@/features/tien-bo/progress-page';

export const metadata: Metadata = { title: 'Tiến bộ' };

export default function Page() {
  return <ProgressPage />;
}
