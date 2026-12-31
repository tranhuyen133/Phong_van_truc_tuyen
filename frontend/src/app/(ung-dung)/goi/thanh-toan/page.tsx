import type { Metadata } from 'next';
import { CheckoutPage } from '@/features/goi/checkout-page';

export const metadata: Metadata = { title: 'Thanh toán gói Pro' };

export default function Page() {
  return <CheckoutPage />;
}
