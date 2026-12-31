import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { homeFor } from '@/lib/session';
import { AppShell } from './app-shell';

vi.mock('next/navigation', () => ({ usePathname: () => '/phong-van/cau-hoi/q1' }));
vi.mock('@/features/thong-bao/notification-bell', () => ({ NotificationBell: () => <span>chuông</span> }));

describe('AppShell cho phỏng vấn viên (spec khong-gian-phong-van-vien)', () => {
  it('menu riêng: Ngân hàng câu hỏi đang sáng, mục chưa làm bị khóa, không có mục luyện tập hay quản trị, có chuông', () => {
    render(<AppShell token="tok" user={{ name: 'Minh', email: 'm@d.vn', role: 'INTERVIEWER' }} onLogout={() => {}}>x</AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    const link = within(nav).getByRole('link', { name: /Ngân hàng câu hỏi/ });
    expect(link).toHaveAttribute('href', '/phong-van/cau-hoi');
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: /Ứng viên/ })).toHaveAttribute('href', '/phong-van/ung-vien');
    expect(within(nav).getByRole('link', { name: /Lịch phỏng vấn/ })).toHaveAttribute('href', '/phong-van/lich');
    for (const label of ['Bảng điều khiển', 'Báo cáo']) {
      expect(nav).toHaveTextContent(label);
      expect(within(nav).queryByRole('link', { name: new RegExp(label) })).not.toBeInTheDocument();
    }
    expect(within(nav).getByRole('link', { name: /Tài khoản/ })).toHaveAttribute('href', '/tai-khoan');
    expect(nav).not.toHaveTextContent('Luyện phỏng vấn');
    expect(nav).not.toHaveTextContent('Quản trị');
    expect(screen.getByText('chuông')).toBeInTheDocument();
  });

  it('quản trị viên không có chuông (API thông báo trả 403)', () => {
    render(<AppShell token="tok" user={{ name: 'Q', email: 'q@d.vn', role: 'ADMIN' }} onLogout={() => {}}>x</AppShell>);
    expect(screen.queryByText('chuông')).not.toBeInTheDocument();
  });

  it('trang chính của phỏng vấn viên là ngân hàng câu hỏi', () => {
    expect(homeFor('INTERVIEWER')).toBe('/phong-van/cau-hoi');
    expect(homeFor('ADMIN')).toBe('/quan-tri');
    expect(homeFor('JOB_SEEKER')).toBe('/trang-chu');
  });
});
