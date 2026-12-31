import type { Metadata } from 'next';
import { ReportPage } from '@/features/quan-tri/report-page';

export const metadata: Metadata = { title: 'Báo cáo theo khoảng ngày' };

export default function Page() {
  return <ReportPage />;
}
