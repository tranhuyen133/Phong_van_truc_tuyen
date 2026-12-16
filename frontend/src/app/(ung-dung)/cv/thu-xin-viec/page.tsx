import type { Metadata } from 'next';
import { CoverLetterPage } from '@/features/cv/cover-letter';

export const metadata: Metadata = { title: 'Viết thư xin việc' };

export default function Page() {
  return <CoverLetterPage />;
}
