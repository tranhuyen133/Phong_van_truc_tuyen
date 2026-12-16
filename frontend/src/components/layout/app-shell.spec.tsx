import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './app-shell';

vi.mock('next/navigation', () => ({ usePathname: () => '/quan-tri' }));

const base = { name: 'Lan', email: 'lan@devmail.vn' };

describe('AppShell: điều hướng theo vai trò (spec quan-tri-chi-phi)', () => {
  it('ADMIN: thấy "Quản trị" và "Tài khoản", không thấy các mục luyện tập', () => {
    render(<AppShell user={{ ...base, role: 'ADMIN' }} onLogout={() => {}}>x</AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(nav).toHaveTextContent('Quản trị');
    expect(nav).toHaveTextContent('Tài khoản');
    expect(nav).not.toHaveTextContent('Luyện phỏng vấn');
    expect(nav).not.toHaveTextContent('Tiến bộ');
  });

  it('ADMIN: có mục "Nhật ký" (FR-46) trỏ /quan-tri/nhat-ky', () => {
    render(<AppShell user={{ ...base, role: 'ADMIN' }} onLogout={() => {}}>x</AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(within(nav).getByRole('link', { name: /Nhật ký/ })).toHaveAttribute('href', '/quan-tri/nhat-ky');
  });

  it('ADMIN: có mục "Cấu hình" (FR-21) trỏ /quan-tri/cau-hinh; người tìm việc không thấy', () => {
    const { unmount } = render(<AppShell user={{ ...base, role: 'ADMIN' }} onLogout={() => {}}>x</AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(within(nav).getByRole('link', { name: /Cấu hình/ })).toHaveAttribute('href', '/quan-tri/cau-hinh');
    unmount();
    render(<AppShell user={{ ...base, role: 'JOB_SEEKER' }} onLogout={() => {}}>x</AppShell>);
    expect(screen.queryByRole('link', { name: /Cấu hình/ })).not.toBeInTheDocument();
  });

  it('ADMIN: thanh bên có "Đề vòng code" (FR-45) trỏ /quan-tri/de; thanh dưới điện thoại không có (đủ 5 mục)', () => {
    render(<AppShell user={{ ...base, role: 'ADMIN' }} onLogout={() => {}}>x</AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(within(nav).getByRole('link', { name: /Đề vòng code/ })).toHaveAttribute('href', '/quan-tri/de');
    const quick = screen.getByRole('navigation', { name: 'Điều hướng nhanh' });
    expect(within(quick).queryByRole('link', { name: /Đề/ })).not.toBeInTheDocument();
    expect(within(quick).getAllByRole('link')).toHaveLength(5);
  });

  it('người tìm việc: có mục "CV của tôi" (FR-38) trỏ /cv, ở cả thanh dưới trên điện thoại', () => {
    render(<AppShell user={{ ...base, role: 'JOB_SEEKER' }} onLogout={() => {}}>x</AppShell>);
    const main = screen.getByRole('navigation', { name: 'Điều hướng chính' });
    expect(within(main).getByRole('link', { name: /CV của tôi/ })).toHaveAttribute('href', '/cv');
    const quick = screen.getByRole('navigation', { name: 'Điều hướng nhanh' });
    expect(within(quick).getByRole('link', { name: /CV/ })).toHaveAttribute('href', '/cv');
  });

  it('người tìm việc: không có mục "Quản trị"', () => {
    render(<AppShell user={{ ...base, role: 'JOB_SEEKER' }} onLogout={() => {}}>x</AppShell>);
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).not.toHaveTextContent('Quản trị');
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toHaveTextContent('Luyện phỏng vấn');
  });
});
