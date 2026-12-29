import type { Metadata } from 'next';
import { ScorecardsPage } from '@/features/quan-tri/scorecards-page';

export const metadata: Metadata = { title: 'Mẫu phiếu chấm' };

export default function Page() {
  return <ScorecardsPage />;
}
