import type { ComponentProps } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationsApi, type AppNotification } from '@/lib/api';
import { resetNavigation, router } from '@/test/mocks';
import { NOTIFICATIONS_CHANGED, NotificationBell } from './notification-bell';

const where = vi.hoisted(() => ({ pathname: '/cv' }));
vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => where.pathname };
});
// Link thật của Next tự chặn hành vi mặc định; ở đây cần biết chuông có chặn hay không.
vi.mock('next/link', () => ({ default: (props: ComponentProps<'a'>) => <a {...props} /> }));

const items: AppNotification[] = [
  { id: 'n1', type: 'FEEDBACK_READY', targetId: 's1', readAt: null, createdAt: new Date().toISOString() },
  { id: 'n2', type: 'PRO_EXPIRED', targetId: 'x', readAt: '2026-12-02T00:00:00.000Z', createdAt: new Date().toISOString() },
];
let wide = true;

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  wide = true;
  where.pathname = '/cv';
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: wide && query === '(min-width: 640px)' }));
  vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue({ count: 1 });
  vi.spyOn(notificationsApi, 'list').mockResolvedValue({ items, unreadCount: 1 });
});

const setup = async () => {
  render(
    <>
      <NotificationBell token="tok" />
      <button type="button">Ngoài bảng</button>
    </>,
  );
  const bell = await screen.findByRole('link', { name: 'Thông báo, 1 chưa đọc' });
  return { bell, user: userEvent.setup() };
};
const openPanel = async () => {
  const s = await setup();
  await s.user.click(s.bell);
  const panel = screen.getByRole('dialog', { name: 'Thông báo' });
  await within(panel).findByRole('list', { name: 'Danh sách thông báo' });
  return { ...s, panel };
};

describe('Bảng thông báo từ chuông (màn 46)', () => {
  it('khổ rộng: bấm chuông mở bảng có số, hai tab, danh sách, link xem tất cả; bấm lại thì đóng', async () => {
    const { bell, user, panel } = await openPanel();
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2);
    expect(within(panel).getByRole('radio', { name: 'Chưa đọc (1)' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Đánh dấu đã đọc tất cả' })).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Xem tất cả thông báo' })).toHaveAttribute('href', '/thong-bao');
    expect(within(panel).queryByRole('heading', { level: 1 })).toBeNull();
    await user.click(bell);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bell).toHaveAttribute('aria-expanded', 'false');
  });

  it('khổ hẹp, Ctrl/Cmd + bấm, hoặc đang ở /thong-bao: không mở bảng, để link chạy bình thường', async () => {
    const { bell } = await setup();
    vi.mocked(notificationsApi.unreadCount).mockResolvedValue({ count: 2 });
    // fireEvent trả false khi preventDefault được gọi.
    expect(fireEvent.click(bell, { metaKey: true })).toBe(true);
    wide = false;
    expect(fireEvent.click(bell)).toBe(true);
    wide = true;
    where.pathname = '/thong-bao';
    act(() => void window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED)));
    await screen.findByRole('link', { name: 'Thông báo, 2 chưa đọc' });
    expect(fireEvent.click(bell)).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Esc đóng bảng và trả focus về chuông; bấm ra ngoài cũng đóng', async () => {
    const { bell, user } = await openPanel();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(bell).toHaveFocus();
    await user.click(bell);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ngoài bảng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('dùng bằng bàn phím: mở thì focus vào bảng, Tab ra khỏi bảng thì đóng', async () => {
    const { user, panel } = await openPanel();
    expect(panel).toHaveFocus();
    within(panel).getByRole('link', { name: 'Xem tất cả thông báo' }).focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Ngoài bảng' })).toHaveFocus();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('bấm một dòng: đánh dấu đã đọc, đóng bảng, mở trang liên quan', async () => {
    const markRead = vi.spyOn(notificationsApi, 'markRead').mockResolvedValue(undefined);
    const { user, panel } = await openPanel();
    await user.click(within(panel).getByRole('button', { name: /Nhận xét buổi luyện đã sẵn sàng/ }));
    expect(markRead).toHaveBeenCalledWith('tok', 'n1');
    expect(router.push).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('đánh dấu tất cả: số trên chuông hết ngay, bảng vẫn mở', async () => {
    vi.spyOn(notificationsApi, 'markAllRead').mockResolvedValue({ count: 1 });
    const { bell, user, panel } = await openPanel();
    vi.mocked(notificationsApi.unreadCount).mockResolvedValue({ count: 0 });
    await user.click(within(panel).getByRole('button', { name: 'Đánh dấu đã đọc tất cả' }));
    await act(async () => undefined);
    expect(bell).toHaveAccessibleName('Thông báo');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
