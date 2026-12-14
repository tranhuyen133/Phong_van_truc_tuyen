import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setSearchParams } from '@/test/mocks';
import { VerifyEmail } from './verify-email';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('VerifyEmail', () => {
  it('chờ xác thực: hiện email, nút gửi lại bị khóa 60 giây (khớp giới hạn backend)', () => {
    setSearchParams('email=lan@gmail.com');
    render(<VerifyEmail />);
    expect(screen.getByRole('heading', { name: 'Kiểm tra hộp thư của bạn' })).toBeInTheDocument();
    expect(screen.getByText('lan@gmail.com')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gửi lại email \(sau 60 giây\)/ })).toBeDisabled();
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
    expect(screen.getByRole('link', { name: /Tiếp tục/ })).toHaveAttribute('href', '/trang-chu');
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
    await vi.advanceTimersByTimeAsync(60_000);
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

  it('mở thẻ chờ mà không có email trên URL nhưng đã đăng nhập: lấy email tài khoản để gửi lại', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue({ id: '1', email: 'lan@devmail.vn', name: 'Lan', role: 'JOB_SEEKER', emailVerified: false });
    const resend = vi.spyOn(authApi, 'resendVerification').mockResolvedValue(undefined);
    render(<VerifyEmail />);
    expect(await screen.findByText('lan@devmail.vn')).toBeInTheDocument();
    await vi.advanceTimersByTimeAsync(60_000);
    await userEvent.click(await screen.findByRole('button', { name: 'Gửi lại email' }));
    expect(resend).toHaveBeenCalledWith('lan@devmail.vn');
    vi.useRealTimers();
  });

  it('không có email và chưa đăng nhập: không gửi email rỗng, mời đăng nhập', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const resend = vi.spyOn(authApi, 'resendVerification');
    render(<VerifyEmail />);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(screen.queryByRole('button', { name: 'Gửi lại email' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đăng nhập để gửi lại' })).toHaveAttribute('href', '/dang-nhap?next=/xac-thuc-email');
    expect(resend).not.toHaveBeenCalled();
    vi.useRealTimers();
  });
});
