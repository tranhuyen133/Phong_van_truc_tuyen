'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { Icon } from '@/components/ui/icon';
import { notificationsApi } from '@/lib/api';
import { NOTIFICATIONS_CHANGED } from './events';
import { NotificationFeed } from './notification-feed';

export { NOTIFICATIONS_CHANGED };
/** FR-43: không realtime, hỏi lại mỗi 60 giây khi tab đang hiện. */
export const POLL_MS = 60_000;

const WIDE = '(min-width: 640px)';

/**
 * Chuông ở thanh trên, hiện số chưa đọc. Lỗi mạng thì giữ số cũ, không báo.
 * Là link tới /thong-bao; từ 640px thì bấm mở bảng nổi (màn 46) thay vì chuyển trang. Khổ hẹp, mở tab mới, hoặc đang ở
 * chính trang đó thì link chạy bình thường. Bảng canh theo thanh trên của `AppShell` (thanh đó là khối định vị).
 */
export function NotificationBell({ token }: { token: string }) {
  const [count, setCount] = useState(0);
  const pathname = usePathname();
  /** Trang lúc mở bảng: sang trang khác thì bảng tự đóng. */
  const [openedOn, setOpenedOn] = useState<{ pathname: string | null } | null>(null);
  const open = openedOn !== null && openedOn.pathname === pathname;
  const box = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLAnchorElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const close = useCallback(() => setOpenedOn(null), []);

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

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      close();
      bell.current?.focus();
    }
    function onPointer(e: PointerEvent) {
      if (e.target instanceof Node && !box.current?.contains(e.target)) close();
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, close]);

  function onBell(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || pathname === '/thong-bao') return;
    if (!window.matchMedia?.(WIDE).matches) return;
    e.preventDefault();
    setOpenedOn(open ? null : { pathname });
  }

  return (
    <div
      ref={box}
      onBlur={(e) => {
        // Tab ra khỏi bảng thì đóng; mất focus vì nút vừa bấm biến mất (relatedTarget null) thì không.
        if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <Link
        ref={bell}
        href="/thong-bao"
        onClick={onBell}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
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
      {open && (
        <div
          ref={panel}
          id={panelId}
          role="dialog"
          aria-label="Thông báo"
          tabIndex={-1}
          className="absolute top-full right-gutter-md mt-2 w-96 overflow-hidden rounded-lg border border-outline bg-surface-container shadow-lg outline-none md:right-gutter-xl"
        >
          <NotificationFeed token={token} variant="panel" onLeave={close} />
        </div>
      )}
    </div>
  );
}
