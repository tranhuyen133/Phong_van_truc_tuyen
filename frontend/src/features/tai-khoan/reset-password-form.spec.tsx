import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { resetNavigation, setSearchParams } from '@/test/mocks';
import { ResetPasswordForm } from './reset-password-form';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
});

describe('ResetPasswordForm', () => {
  it('không có token trong link: hiện trạng thái link hết hạn', () => {
    render(<ResetPasswordForm />);
    expect(screen.getByRole('heading', { name: /Link đã hết hạn/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Gửi link mới/ })).toHaveAttribute('href', '/quen-mat-khau');
  });

  it('nhập lại không khớp: báo lỗi', async () => {
    setSearchParams('token=abc');
    render(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'Matkhau123');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu'), 'Matkhau124');
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại mật khẩu' }));
    expect(screen.getByLabelText('Nhập lại mật khẩu')).toHaveAccessibleDescription('Mật khẩu nhập lại không khớp');
  });

  it('hiện độ mạnh mật khẩu', async () => {
    setSearchParams('token=abc');
    render(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'Matkhau123');
    expect(screen.getByText('Mạnh')).toBeInTheDocument();
  });

  it('thành công: gửi token + mật khẩu, hiện thẻ thành công có nút Đăng nhập', async () => {
    setSearchParams('token=abc');
    const reset = vi.spyOn(authApi, 'resetPassword').mockResolvedValue(undefined);
    render(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'Matkhau123');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu'), 'Matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại mật khẩu' }));

    expect(reset).toHaveBeenCalledWith({ token: 'abc', password: 'Matkhau123' });
    expect(await screen.findByRole('heading', { name: 'Đổi mật khẩu thành công' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Đăng nhập/ })).toHaveAttribute('href', '/dang-nhap');
  });

  it('backend báo link không hợp lệ (400/410): chuyển sang trạng thái link hết hạn', async () => {
    setSearchParams('token=abc');
    vi.spyOn(authApi, 'resetPassword').mockRejectedValue(new ApiError(410, ['Link đã hết hạn']));
    render(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'Matkhau123');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu'), 'Matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại mật khẩu' }));
    expect(await screen.findByRole('heading', { name: /Link đã hết hạn/ })).toBeInTheDocument();
  });
});
