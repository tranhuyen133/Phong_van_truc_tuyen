'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { notificationsApi } from '@/lib/api';

/** Sự kiện trên window: trang thông báo vừa đổi trạng thái đọc, chuông hỏi lại số ngay. */
export const NOTIFICATIONS_CHANGED = 'thong-bao:doi';
/** FR-43: không realtime, hỏi lại mỗi 60 giây khi tab đang hiện. */
export const POLL_MS = 60_000;

/** Chuông ở thanh trên: link tới /thong-bao, hiện số chưa đọc. Lỗi mạng thì giữ số cũ, không báo. */
export function NotificationBell({ token }: { token: string }) {
  const [count, setCount] = useState(0);

  const refresh = useCallback(() => {
    if (document.visibilityState !== 'visible') return;
    notificationsApi
      .unreadCount(token)
      .then((r) => setCount(r.count))
      .catch(() => undefined);
  }, [token]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh);
    };
  }, [refresh]);

  return (
    <Link
      href="/thong-bao"
      aria-label={count > 0 ? `Thông báo, ${count} chưa đọc` : 'Thông báo'}
      className="relative flex size-9 items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-low"
    >
      <Icon name="notifications" className="text-headline-md" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1 -right-1 flex min-w-5 items-center justify-center rounded-full bg-accent-container px-1 font-label text-label-sm text-on-accent-container"
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}
