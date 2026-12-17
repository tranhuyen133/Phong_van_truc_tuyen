import type { Metadata } from 'next';
import { AuditLogPage } from '@/features/quan-tri/audit-log-page';

export const metadata: Metadata = { title: 'Nhật ký thao tác' };

export default function Page() {
  return <AuditLogPage />;
}
