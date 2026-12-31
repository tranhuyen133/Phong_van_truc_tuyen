import type { Metadata } from 'next';
import { ResumesPage } from '@/features/cv/resume-list';

export const metadata: Metadata = { title: 'CV của tôi' };

export default function Page() {
  return <ResumesPage />;
}
