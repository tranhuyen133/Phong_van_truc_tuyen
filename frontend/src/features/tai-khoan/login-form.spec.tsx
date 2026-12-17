import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { resetNavigation, router, setSearchParams } from '@/test/mocks';
import { LoginForm } from './login-form';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams };
});

const user = { id: '1', email: 'lan@devmail.vn', name: 'Lan', role: 'JOB_SEEKER' as const, emailVerified: true };

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('LoginForm', () => {
  it('không có nút Google/GitHub (ngoài phạm vi SRS)', () => {
    render(<LoginForm />);
    expect(screen.queryByText(/Google/)).toBeNull();
    expect(screen.queryByText(/GitHub/)).toBeNull();
  });

  it('bỏ trống: báo lỗi từng ô, không gọi API', async () => {
    const login = vi.spyOn(authApi, 'login');
    render(<LoginForm />);
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Vui lòng nhập email');
    expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Vui lòng nhập mật khẩu');
    expect(login).not.toHaveBeenCalled();
  });

  it('đúng: gọi API, lưu token, chuyển sang trang chủ', async () => {
    const login = vi.spyOn(authApi, 'login').mockResolvedValue({ accessToken: 'tok', user });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(login).toHaveBeenCalledWith({ email: 'lan@devmail.vn', password: 'matkhau123' });
    expect(getToken()).toBe('tok');
    expect(router.replace).toHaveBeenCalledWith('/trang-chu');
  });

  it('ADMIN đăng nhập (không có ?next=) → về /quan-tri (spec quan-tri-chi-phi)', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({ accessToken: 'tok', user: { ...user, role: 'ADMIN' } });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'admin@demo.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(router.replace).toHaveBeenCalledWith('/quan-tri');
  });

  it('ADMIN có ?next=/tai-khoan → về đúng trang đó', async () => {
    setSearchParams('next=/tai-khoan');
    vi.spyOn(authApi, 'login').mockResolvedValue({ accessToken: 'tok', user: { ...user, role: 'ADMIN' } });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'admin@demo.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(router.replace).toHaveBeenCalledWith('/tai-khoan');
  });

  it('FR-37: đã bật 2FA → chưa lưu token, hiện bước nhập mã; mã đúng → lưu token, chuyển trang', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({ twoFactorRequired: true, ticket: 've', email: 'lan@devmail.vn' });
    const second = vi.spyOn(authApi, 'loginTwoFactor').mockResolvedValue({ accessToken: 'tok', user });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByRole('heading', { name: 'Nhập mã xác thực 2 lớp' })).toBeInTheDocument();
    expect(getToken()).toBeNull();
    expect(router.replace).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Mã 6 số từ ứng dụng xác thực'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(second).toHaveBeenCalledWith({ ticket: 've', code: '123456' });
    expect(getToken()).toBe('tok');
    expect(router.replace).toHaveBeenCalledWith('/trang-chu');
  });

  it('FR-37: "Quay lại đăng nhập" về form mật khẩu, mật khẩu đã xóa', async () => {
    vi.spyOn(authApi, 'login').mockResolvedValue({ twoFactorRequired: true, ticket: 've', email: 'lan@devmail.vn' });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Quay lại đăng nhập' }));
    expect(screen.getByLabelText('Email')).toHaveValue('lan@devmail.vn');
    expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
  });

  it('sai mật khẩu: hiện câu báo của backend, đánh dấu cả hai ô', async () => {
    vi.spyOn(authApi, 'login').mockRejectedValue(new ApiError(401, ['Email hoặc mật khẩu không đúng']));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'sai');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng');
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('aria-invalid', 'true');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('đang gửi: nút bị khóa', async () => {
    vi.spyOn(authApi, 'login').mockReturnValue(new Promise(() => {}));
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    expect(screen.getByRole('button', { name: /Đăng nhập/ })).toBeDisabled();
  });

  it('có liên kết Quên mật khẩu và Đăng ký', () => {
    render(<LoginForm />);
    expect(screen.getByRole('link', { name: 'Quên mật khẩu?' })).toHaveAttribute('href', '/quen-mat-khau');
    expect(screen.getByRole('link', { name: 'Đăng ký' })).toHaveAttribute('href', '/dang-ky');
  });
});
