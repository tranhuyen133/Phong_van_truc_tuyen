import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notificationsApi } from '@/lib/api';
import { AppShell } from './app-shell';

vi.mock('next/navigation', () => ({ usePathname: () => '/trang-chu' }));

const base = { name: 'Lan', email: 'lan@devmail.vn' };

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('AppShell: chuông thông báo (FR-43)', () => {
  it('người tìm việc có token: có chuông với số chưa đọc', async () => {
    vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue({ count: 2 });
    render(
      <AppShell user={{ ...base, role: 'JOB_SEEKER' }} token="tok" onLogout={() => {}}>
        x
      </AppShell>,
    );
    expect(await screen.findByRole('link', { name: 'Thông báo, 2 chưa đọc' })).toHaveAttribute('href', '/thong-bao');
  });

  it('quản trị hoặc chưa có token: không có chuông, không gọi API', () => {
    const spy = vi.spyOn(notificationsApi, 'unreadCount').mockResolvedValue({ count: 2 });
    const { unmount } = render(
      <AppShell user={{ ...base, role: 'ADMIN' }} token="tok" onLogout={() => {}}>
        x
      </AppShell>,
    );
    expect(screen.queryByRole('link', { name: /Thông báo/ })).not.toBeInTheDocument();
    unmount();
    render(
      <AppShell user={{ ...base, role: 'JOB_SEEKER' }} onLogout={() => {}}>
        x
      </AppShell>,
    );
    expect(screen.queryByRole('link', { name: /Thông báo/ })).not.toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });
});
