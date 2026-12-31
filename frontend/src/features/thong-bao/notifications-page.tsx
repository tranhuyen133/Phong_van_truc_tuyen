'use client';

import { ProtectedPage } from '@/components/layout/protected-page';
import { NotificationFeed } from './notification-feed';

export function NotificationsPage() {
  return <ProtectedPage>{(s) => <NotificationList token={s.token} />}</ProtectedPage>;
}

/** FR-43 (màn 50): trang đầy đủ, cũng là nơi chuông mở ra trên điện thoại. */
export function NotificationList({ token }: { token: string }) {
  return <NotificationFeed token={token} variant="page" />;
}
