import type { Metadata } from 'next';
import { ProgressPage } from '@/features/tien-bo/progress-page';

export const metadata: Metadata = { title: 'Tiến bộ — InterviewHub' };

export default function Page() {
  return <ProgressPage />;
}
