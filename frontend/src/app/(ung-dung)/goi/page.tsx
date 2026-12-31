import type { Metadata } from 'next';
import { PlansPage } from '@/features/goi/plans-page';

export const metadata: Metadata = { title: 'Gói dịch vụ' };

export default function Page() {
  return <PlansPage />;
}
