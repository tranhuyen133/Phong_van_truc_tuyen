import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { resetNavigation, router, setSearchParams } from '@/test/mocks';
import { VerifyEmail } from './verify-email';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
});

describe('VerifyEmail', () => {
  it('chờ xác thực: hiện email, nút gửi lại bị khóa 45 giây', () => {
    setSearchParams('email=lan@gmail.com');
    render(<VerifyEmail />);
    expect(screen.getByRole('heading', { name: 'Kiểm tra hộp thư của bạn' })).toBeInTheDocument();
    expect(screen.getByText('lan@gmail.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi lại email \(sau 45 giây\)/ })).toBeDisabled();
  });

  it('email Gmail: có nút Mở Gmail; email khác thì không', () => {
    setSearchParams('email=lan@gmail.com');
    const { unmount } = render(<VerifyEmail />);
    expect(screen.getByRole('link', { name: /Mở Gmail/ })).toHaveAttribute('href', 'https://mail.google.com');
    unmount();
    setSearchParams('email=lan@devmail.vn');
    render(<VerifyEmail />);
    expect(screen.queryByRole('link', { name: /Mở Gmail/ })).toBeNull();
  });

  it('mở từ link trong email (có token): xác thực xong hiện thẻ thành công', async () => {
    setSearchParams('token=abc');
    const verify = vi.spyOn(authApi, 'verifyEmail').mockResolvedValue({ email: 'lan@gmail.com' });
    render(<VerifyEmail />);
    expect(await screen.findByRole('heading', { name: 'Email đã được xác thực' })).toBeInTheDocument();
    expect(verify).toHaveBeenCalledWith('abc');
    expect(screen.getByRole('link', { name: /Tiếp tục/ })).toHaveAttribute('href', '/tai-khoan');
  });

  it('token hỏng: báo lỗi, cho quay lại đăng nhập', async () => {
    setSearchParams('token=abc');
    vi.spyOn(authApi, 'verifyEmail').mockRejectedValue(new ApiError(410, ['Link xác thực đã hết hạn']));
    render(<VerifyEmail />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Link xác thực đã hết hạn');
  });

  it('gửi lại email khi hết thời gian chờ', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    setSearchParams('email=lan@devmail.vn');
    const resend = vi.spyOn(authApi, 'resendVerification').mockResolvedValue(undefined);
    render(<VerifyEmail />);
    await vi.advanceTimersByTimeAsync(45_000);
    const btn = await screen.findByRole('button', { name: 'Gửi lại email' });
    await userEvent.click(btn);
    expect(resend).toHaveBeenCalledWith('lan@devmail.vn');
    vi.useRealTimers();
  });

  it('token bị xóa khỏi URL sau khi đọc: vẫn hiện kết quả xác thực (lỗi Playwright bắt được)', async () => {
    setSearchParams('token=abc');
    router.replace.mockImplementation(() => setSearchParams(''));
    vi.spyOn(authApi, 'verifyEmail').mockResolvedValue({ email: 'lan@gmail.com' });
    const { rerender } = render(<VerifyEmail />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/xac-thuc-email'));
    rerender(<VerifyEmail />); // Next vẽ lại trang khi URL đổi
    expect(await screen.findByRole('heading', { name: 'Email đã được xác thực' })).toBeInTheDocument();
  });
});
