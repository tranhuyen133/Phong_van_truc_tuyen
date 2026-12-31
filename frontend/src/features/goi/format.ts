import type { BadgeTone } from '@/components/ui/badge';
import type { PaymentStatus } from '@/lib/api';

/** 99000 → "99.000 đ". */
export function vnd(n: number): string {
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} đ`;
}

/** Ngày theo giờ Việt Nam, dạng 20/12/2026. */
export function vnDate(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

/** Hạn Pro sau khi mua thêm `days` ngày: còn hạn thì cộng dồn, hết hạn thì tính từ bây giờ (như backend). Chỉ để hiển thị. */
export function proEnd(proUntil: string | null, days: number, now: Date): string {
  const from = Math.max(now.getTime(), proUntil ? new Date(proUntil).getTime() : 0);
  return new Date(from + days * 24 * 60 * 60 * 1000).toISOString();
}

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Chờ thanh toán', tone: 'neutral' },
  PAID: { label: 'Đã thanh toán', tone: 'success' },
  CANCELLED: { label: 'Đã hủy', tone: 'neutral' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
  FAILED: { label: 'Lỗi', tone: 'error' },
  AMOUNT_MISMATCH: { label: 'Lệch số tiền', tone: 'error' },
};
