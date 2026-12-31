import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, notificationsApi } from '@/lib/api';
import { NOTIFICATIONS_CHANGED, NotificationBell } from './notification-bell';

let visibility: DocumentVisibilityState = 'visible';

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('NotificationBell (FR-43)', () => {
  it('link tới /thong-bao, nhãn đọc số chưa đọc, hiện số; quá 9 thì "9+"', async () => {
    vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue({ count: 12 });
    render(<NotificationBell token="tok" />);
    const link = await screen.findByRole('link', { name: 'Thông báo, 12 chưa đọc' });
    expect(link).toHaveAttribute('href', '/thong-bao');
    expect(link).toHaveTextContent('9+');
  });

  it('0 chưa đọc: nhãn "Thông báo", không có số', async () => {
    const spy = vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue({ count: 0 });
    render(<NotificationBell token="tok" />);
    await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    expect(screen.getByRole('link', { name: 'Thông báo' })).not.toHaveTextContent(/\d/);
  });

  it('hỏi lại mỗi 60 giây khi tab đang hiện; tab ẩn thì không hỏi; hiện lại thì hỏi ngay', async () => {
    const spy = vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue({ count: 1 });
    render(<NotificationBell token="tok" />);
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(spy).toHaveBeenCalledTimes(2);
    visibility = 'hidden';
    await act(() => vi.advanceTimersByTimeAsync(120_000));
    expect(spy).toHaveBeenCalledTimes(2);
    visibility = 'visible';
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('trang thông báo đổi trạng thái đọc → chuông hỏi lại ngay', async () => {
    const spy = vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValueOnce({ count: 3 }).mockResolvedValue({ count: 0 });
    render(<NotificationBell token="tok" />);
    await screen.findByRole('link', { name: 'Thông báo, 3 chưa đọc' });
    await act(async () => {
      window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
    });
    expect(await screen.findByRole('link', { name: 'Thông báo' })).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('lỗi khi hỏi lại: giữ số cũ, không báo lỗi', async () => {
    vi.spyOn(notificationsApi, 'unreadCount')
      .mockResolvedValueOnce({ count: 2 })
      .mockRejectedValue(new ApiError(500, ['Lỗi']));
    render(<NotificationBell token="tok" />);
    await screen.findByRole('link', { name: 'Thông báo, 2 chưa đọc' });
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.getByRole('link', { name: 'Thông báo, 2 chưa đọc' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gỡ ra thì ngừng hỏi', async () => {
    const spy = vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue({ count: 1 });
    const { unmount } = render(<NotificationBell token="tok" />);
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(1));
    unmount();
    await act(() => vi.advanceTimersByTimeAsync(180_000));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
