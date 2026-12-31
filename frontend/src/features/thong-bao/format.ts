import type { AppNotification } from '@/lib/api';

export type NotificationTone = 'success' | 'warning' | 'error';

/** Chữ, icon, màu ô icon và trang đích của một thông báo, dựng từ loại + id (backend không gửi chữ). */
export function describeNotification(n: AppNotification): { text: string; href: string; icon: string; tone: NotificationTone } {
  const id = encodeURIComponent(n.targetId);
  switch (n.type) {
    case 'FEEDBACK_READY':
      return { text: 'Nhận xét buổi luyện đã sẵn sàng.', href: `/luyen-tap/${id}/nhan-xet`, icon: 'rate_review', tone: 'success' };
    case 'SESSION_ABANDONED':
      return { text: 'Một buổi luyện bị bỏ dở.', href: `/luyen-tap/${id}`, icon: 'pause_circle', tone: 'warning' };
    case 'PAYMENT_SUCCEEDED':
      return { text: 'Thanh toán thành công, Pro đã được kích hoạt.', href: '/goi', icon: 'payments', tone: 'success' };
    case 'PRO_EXPIRING':
      return { text: 'Gói Pro sắp hết hạn (còn dưới 3 ngày).', href: '/goi', icon: 'schedule', tone: 'warning' };
    case 'PRO_EXPIRED':
      return { text: 'Gói Pro đã hết hạn.', href: '/goi', icon: 'event_busy', tone: 'error' };
  }
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** "Vừa xong", "12 phút trước", "2 giờ trước", "3 ngày trước"; quá 7 ngày thì ngày dd/mm/yyyy (giờ Việt Nam). */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const ms = now.getTime() - new Date(iso).getTime();
  if (ms < MIN) return 'Vừa xong';
  if (ms < HOUR) return `${Math.floor(ms / MIN)} phút trước`;
  if (ms < DAY) return `${Math.floor(ms / HOUR)} giờ trước`;
  if (ms <= 7 * DAY) return `${Math.floor(ms / DAY)} ngày trước`;
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(iso),
  );
}
