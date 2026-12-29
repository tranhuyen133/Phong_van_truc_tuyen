import type { Metadata } from 'next';
import { WorkspacePage } from '@/features/quan-tri/workspace-page';

export const metadata: Metadata = { title: 'Cài đặt' };

export default function Page() {
  return <WorkspacePage />;
}
