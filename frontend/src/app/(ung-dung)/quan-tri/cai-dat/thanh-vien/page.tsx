import type { Metadata } from 'next';
import { MembersPage } from '@/features/quan-tri/members-page';

export const metadata: Metadata = { title: 'Thành viên' };

export default function Page() {
  return <MembersPage />;
}
