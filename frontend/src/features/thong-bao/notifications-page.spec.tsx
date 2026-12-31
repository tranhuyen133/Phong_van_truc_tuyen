import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, notificationsApi, type AppNotification } from '@/lib/api';
import { resetNavigation, router } from '@/test/mocks';
import { NOTIFICATIONS_CHANGED } from './notification-bell';
import { NotificationList } from './notifications-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/thong-bao' };
});

const unread: AppNotification = { id: 'n1', type: 'FEEDBACK_READY', targetId: 's1', readAt: null, createdAt: new Date().toISOString() };
const read: AppNotification = {
  id: 'n2',
  type: 'PRO_EXPIRED',
  targetId: '2026-12-01T00:00:00.000Z',
  readAt: '2026-12-02T00:00:00.000Z',
  createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
};

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
});

describe('NotificationList (/thong-bao, FR-43)', () => {
  it('tiêu đề có số chưa đọc; tab "Tất cả" hiện mọi thông báo, dòng chưa đọc có dấu', async () => {
    vi.spyOn(notificationsApi, 'list').mockResolvedValue({ items: [unread, read], unreadCount: 1 });
    render(<NotificationList token="tok" />);
    const list = await screen.findByRole('list', { name: 'Danh sách thông báo' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Nhận xét buổi luyện đã sẵn sàng.');
    expect(rows[0]).toHaveTextContent('Vừa xong');
    expect(within(rows[0]).getByText('Chưa đọc')).toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('2 giờ trước');
    expect(within(rows[1]).queryByText('Chưa đọc')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Tất cả' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Chưa đọc (1)' })).not.toBeChecked();
  });

  it('tab "Chưa đọc" gọi danh sách lọc', async () => {
    const list = vi
      .spyOn(notificationsApi, 'list')
      .mockResolvedValueOnce({ items: [unread, read], unreadCount: 1 })
      .mockResolvedValueOnce({ items: [unread], unreadCount: 1 });
    render(<NotificationList token="tok" />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Chưa đọc (1)' }));
    expect(list).toHaveBeenLastCalledWith('tok', 'unread');
    expect(await screen.findAllByRole('listitem')).toHaveLength(1);
  });

  it('bấm dòng chưa đọc: đánh dấu đã đọc, báo chuông, rồi đi tới trang của thông báo', async () => {
    vi.spyOn(notificationsApi, 'list').mockResolvedValue({ items: [unread, read], unreadCount: 1 });
    const markRead = vi.spyOn(notificationsApi, 'markRead').mockResolvedValue(undefined);
    const changed = vi.fn();
    window.addEventListener(NOTIFICATIONS_CHANGED, changed);
    render(<NotificationList token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: /Nhận xét buổi luyện đã sẵn sàng/ }));
    expect(markRead).toHaveBeenCalledWith('tok', 'n1');
    expect(changed).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet');
    window.removeEventListener(NOTIFICATIONS_CHANGED, changed);
  });

  it('bấm dòng đã đọc: không gọi đánh dấu, vẫn đi tới; đánh dấu lỗi vẫn đi tới', async () => {
    vi.spyOn(notificationsApi, 'list').mockResolvedValue({ items: [unread, read], unreadCount: 1 });
    const markRead = vi.spyOn(notificationsApi, 'markRead').mockRejectedValue(new ApiError(500, ['Lỗi']));
    render(<NotificationList token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: /Gói Pro đã hết hạn/ }));
    expect(markRead).not.toHaveBeenCalled();
    expect(router.push).toHaveBeenLastCalledWith('/goi');
    await userEvent.click(screen.getByRole('button', { name: /Nhận xét buổi luyện/ }));
    expect(router.push).toHaveBeenLastCalledWith('/luyen-tap/s1/nhan-xet');
  });

  it('"Đánh dấu đã đọc tất cả": gọi API, dòng hết dấu chưa đọc, nút ẩn khi không còn chưa đọc', async () => {
    vi.spyOn(notificationsApi, 'list').mockResolvedValue({ items: [unread, read], unreadCount: 1 });
    const all = vi.spyOn(notificationsApi, 'markAllRead').mockResolvedValue({ count: 1 });
    render(<NotificationList token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Đánh dấu đã đọc tất cả' }));
    expect(all).toHaveBeenCalledWith('tok');
    expect(screen.queryByText('Chưa đọc')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Chưa đọc (0)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đánh dấu đã đọc tất cả' })).not.toBeInTheDocument();
  });

  it('trống: "Chưa có thông báo nào."; tab chưa đọc trống: "Bạn đã đọc hết thông báo."', async () => {
    vi.spyOn(notificationsApi, 'list')
      .mockResolvedValueOnce({ items: [], unreadCount: 0 })
      .mockResolvedValueOnce({ items: [], unreadCount: 0 });
    render(<NotificationList token="tok" />);
    expect(await screen.findByText('Chưa có thông báo nào.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Chưa đọc (0)' }));
    expect(await screen.findByText('Bạn đã đọc hết thông báo.')).toBeInTheDocument();
  });

  it('tải lỗi: báo lỗi', async () => {
    vi.spyOn(notificationsApi, 'list').mockRejectedValue(new ApiError(500, ['Máy chủ lỗi']));
    render(<NotificationList token="tok" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Máy chủ lỗi');
  });
});
