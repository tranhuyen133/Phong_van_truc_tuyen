import type { Metadata } from 'next';
import { CandidatesPage } from '@/features/phong-van/candidates-page';

export const metadata: Metadata = { title: 'Ứng viên' };

export default function Page() {
  return <CandidatesPage />;
}
