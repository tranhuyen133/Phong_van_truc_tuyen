'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, notificationsApi, type AppNotification } from '@/lib/api';
import { describeNotification, timeAgo } from './format';
import { NOTIFICATIONS_CHANGED } from './notification-bell';

type Filter = 'all' | 'unread';

export function NotificationsPage() {
  return <ProtectedPage>{(s) => <NotificationList token={s.token} />}</ProtectedPage>;
}

/** FR-43 (màn 46, 50): hai tab Tất cả / Chưa đọc, bấm dòng thì đánh dấu đã đọc rồi mở trang liên quan. */
export function NotificationList({ token }: { token: string }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    notificationsApi
      .list(token, filter)
      .then((r) => {
        if (cancelled) return;
        setItems(r.items);
        setUnreadCount(r.unreadCount);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Không tải được thông báo. Vui lòng thử lại.');
      });
    return () => {
      cancelled = true;
    };
  }, [token, filter]);

  function changed() {
    window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
  }

  async function open(n: AppNotification) {
    if (!n.readAt) {
      // Đánh dấu lỗi thì vẫn mở trang: việc chính của người dùng là xem nội dung.
      await notificationsApi
        .markRead(token, n.id)
        .then(() => changed())
        .catch(() => undefined);
    }
    router.push(describeNotification(n).href);
  }

  async function readAll() {
    try {
      await notificationsApi.markAllRead(token);
      const now = new Date().toISOString();
      setItems((list) => (filter === 'unread' ? [] : (list ?? []).map((n) => ({ ...n, readAt: n.readAt ?? now }))));
      setUnreadCount(0);
      changed();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không đánh dấu được. Vui lòng thử lại.');
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <h1 className="flex items-center gap-3 font-headline text-headline-lg text-on-surface">
          Thông báo
          {unreadCount > 0 && (
            <span className="flex min-w-8 items-center justify-center rounded-full bg-accent-container px-2 font-label text-label-lg text-on-accent-container">
              {unreadCount}
            </span>
          )}
        </h1>
        {unreadCount > 0 && (
          <Button variant="secondary" onClick={() => void readAll()}>
            <Icon name="done_all" className="text-title-md" />
            Đánh dấu đã đọc tất cả
          </Button>
        )}
      </header>

      <SegmentedControl<Filter>
        label="Lọc thông báo"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'Tất cả' },
          { value: 'unread', label: `Chưa đọc (${unreadCount})` },
        ]}
      />

      {error && <Alert tone="error">{error}</Alert>}

      {!items && !error && <Skeleton className="h-40" />}

      {items && items.length === 0 && (
        <EmptyState icon="notifications_none">
          {filter === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo nào.'}
        </EmptyState>
      )}

      {items && items.length > 0 && (
        <Card className="overflow-hidden p-0">
          <ul aria-label="Danh sách thông báo" className="divide-y divide-outline">
            {items.map((n) => {
              const d = describeNotification(n);
              const unread = !n.readAt;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => void open(n)}
                    className={cn(
                      'flex w-full items-start gap-gutter-sm px-gutter-md py-gutter-sm text-left transition-colors duration-state-change ease-state-change',
                      unread ? 'bg-primary-container hover:bg-surface-container-low' : 'bg-surface hover:bg-surface-container-low',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-md border border-outline bg-surface-container text-primary"
                    >
                      <Icon name={d.icon} className="text-title-md" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className={cn('font-body text-body-md', unread ? 'text-on-surface' : 'text-on-surface-variant')}>{d.text}</span>
                      <span className="font-body text-body-sm text-on-surface-variant">{timeAgo(n.createdAt)}</span>
                    </span>
                    {unread && (
                      <span className="mt-2 flex items-center">
                        <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
                        <span className="sr-only">Chưa đọc</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
