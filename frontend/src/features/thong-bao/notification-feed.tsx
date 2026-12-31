'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, notificationsApi, type AppNotification } from '@/lib/api';
import { NOTIFICATIONS_CHANGED } from './events';
import { describeNotification, timeAgo, type NotificationTone } from './format';

type Filter = 'all' | 'unread';

const TILE: Record<NotificationTone, string> = {
  info: 'border-primary bg-surface-container text-primary-text',
  success: 'border-success bg-success-container text-on-success-container',
  warning: 'border-accent bg-accent-container text-on-accent-container',
  error: 'border-error bg-error-container text-on-error-container',
};

/**
 * Danh sách thông báo (màn 46, 50), dùng chung cho trang /thong-bao và bảng nổi từ chuông để hai nơi không lệch nhau:
 * hai tab Tất cả / Chưa đọc, bấm dòng thì đánh dấu đã đọc rồi mở trang liên quan.
 */
export function NotificationFeed({ token, variant, onLeave }: { token: string; variant: 'page' | 'panel'; onLeave?: () => void }) {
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
    onLeave?.();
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

  const panel = variant === 'panel';
  const Heading = panel ? 'h2' : 'h1';
  return (
    <div className={panel ? 'flex flex-col' : 'mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg'}>
      <div className={cn('flex flex-col', panel ? 'gap-3 border-b border-outline p-gutter-md' : 'gap-gutter-lg')}>
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <Heading className={cn('flex items-center font-headline text-on-surface', panel ? 'gap-2 text-title-md' : 'gap-3 text-headline-lg')}>
            Thông báo
            {unreadCount > 0 && (
              <span
                className={cn(
                  'flex items-center justify-center rounded-full bg-accent-container px-2 font-label text-on-accent-container',
                  panel ? 'min-w-6 text-label-sm' : 'min-w-8 text-label-lg',
                )}
              >
                {unreadCount}
              </span>
            )}
          </Heading>
          {unreadCount > 0 && (
            <Button variant={panel ? 'ghost' : 'secondary'} size={panel ? 'sm' : 'md'} onClick={() => void readAll()}>
              <Icon name="done_all" className="text-title-md" />
              Đánh dấu đã đọc tất cả
            </Button>
          )}
        </header>

        <div>
          <SegmentedControl<Filter>
            label="Lọc thông báo"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Tất cả' },
              { value: 'unread', label: `Chưa đọc (${unreadCount})` },
            ]}
          />
        </div>
      </div>

      {error && (
        <Alert tone="error" className={panel ? 'm-gutter-md' : undefined}>
          {error}
        </Alert>
      )}

      {!items && !error && <Skeleton className="h-40" />}

      {items && items.length === 0 && (
        <EmptyState icon="notifications_none" inline={panel}>
          {filter === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo nào.'}
        </EmptyState>
      )}

      {items && items.length > 0 && (
        <div className={panel ? 'max-h-96 overflow-y-auto' : 'overflow-hidden rounded-lg border border-outline'}>
          <ul aria-label="Danh sách thông báo" className="divide-y divide-outline">
            {items.map((n) => (
              <Row key={n.id} n={n} onOpen={() => void open(n)} />
            ))}
          </ul>
        </div>
      )}

      {panel && (
        <Link
          href="/thong-bao"
          onClick={onLeave}
          className="flex items-center gap-2 border-t border-outline bg-surface-container-low px-gutter-md py-3 font-label text-label-lg text-primary-text hover:underline"
        >
          <Icon name="list" className="text-title-md" />
          Xem tất cả thông báo
        </Link>
      )}
    </div>
  );
}

function Row({ n, onOpen }: { n: AppNotification; onOpen: () => void }) {
  const d = describeNotification(n);
  const unread = !n.readAt;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'flex w-full items-start gap-gutter-sm px-gutter-md py-gutter-sm text-left transition-colors duration-state-change ease-state-change hover:bg-surface-container-low',
          unread ? 'bg-primary-container' : 'bg-surface-container',
        )}
      >
        <span aria-hidden="true" className={cn('flex size-10 shrink-0 items-center justify-center rounded-md border', TILE[d.tone])}>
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
}
