import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { resetNavigation, router } from '@/test/mocks';
import { RegisterForm } from './register-form';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams };
});

const user = { id: '1', email: 'lan@devmail.vn', name: 'Lan', role: 'JOB_SEEKER' as const, emailVerified: true };

async function fill({ age = true } = {}) {
  await userEvent.type(screen.getByLabelText('Họ tên'), 'Nguyễn Lan');
  await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
  if (age) await userEvent.click(screen.getByRole('checkbox', { name: /đủ 16 tuổi/ }));
}

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('RegisterForm', () => {
  it('vào thẳng form, không có bước chọn vai trò, không có Google/GitHub', () => {
    render(<RegisterForm />);
    expect(screen.queryByText(/nhà tuyển dụng/i)).toBeNull();
    expect(screen.queryByText(/Google/)).toBeNull();
    expect(screen.queryByText(/GitHub/)).toBeNull();
  });

  it('chưa tích đủ 16 tuổi: báo lỗi, không gọi API', async () => {
    const register = vi.spyOn(authApi, 'register');
    render(<RegisterForm />);
    await fill({ age: false });
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

    expect(screen.getByRole('checkbox', { name: /đủ 16 tuổi/ })).toHaveAccessibleDescription(
      'Bạn cần xác nhận đã đủ 16 tuổi',
    );
    expect(register).not.toHaveBeenCalled();
  });

  it('mật khẩu ngắn: báo lỗi', async () => {
    render(<RegisterForm />);
    await userEvent.type(screen.getByLabelText('Mật khẩu'), '123');
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Mật khẩu tối thiểu 8 ký tự');
  });

  it('hợp lệ: gửi tên, email, mật khẩu; lưu token; sang trang xác thực email', async () => {
    const register = vi.spyOn(authApi, 'register').mockResolvedValue({ accessToken: 'tok', user });
    render(<RegisterForm />);
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));

    expect(register).toHaveBeenCalledWith({ name: 'Nguyễn Lan', email: 'lan@devmail.vn', password: 'matkhau123', ageConfirmed: true });
    expect(getToken()).toBe('tok');
    expect(router.push).toHaveBeenCalledWith('/xac-thuc-email?email=lan%40devmail.vn');
  });

  it('email đã dùng: hiện câu báo của backend', async () => {
    vi.spyOn(authApi, 'register').mockRejectedValue(new ApiError(409, ['Email đã được sử dụng']));
    render(<RegisterForm />);
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Email đã được sử dụng');
  });

  it('có link tới chính sách dữ liệu cá nhân', () => {
    render(<RegisterForm />);
    expect(screen.getByRole('link', { name: /Chính sách dữ liệu cá nhân/ })).toHaveAttribute('href', '/chinh-sach-du-lieu');
  });
});
