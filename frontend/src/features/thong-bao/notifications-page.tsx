'use client';

import { ProtectedPage } from '@/components/layout/protected-page';
import type { Role } from '@/lib/api';
import { NotificationFeed } from './notification-feed';

/** Quản trị viên không có thông báo (API trả 403). */
const READERS: Role[] = ['JOB_SEEKER', 'INTERVIEWER'];

export function NotificationsPage() {
  return <ProtectedPage role={READERS}>{(s) => <NotificationList token={s.token} />}</ProtectedPage>;
}

/** FR-43 (màn 50): trang đầy đủ, cũng là nơi chuông mở ra trên điện thoại. */
export function NotificationList({ token }: { token: string }) {
  return <NotificationFeed token={token} variant="page" />;
}
