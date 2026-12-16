import type { Metadata } from 'next';
import { AdminPage } from '@/features/quan-tri/admin-page';

export const metadata: Metadata = { title: 'Quản trị' };

export default function Page() {
  return <AdminPage />;
}
