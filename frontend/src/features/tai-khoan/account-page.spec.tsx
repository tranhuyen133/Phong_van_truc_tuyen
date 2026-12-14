import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { getToken, saveToken } from '@/lib/session';
import { resetNavigation, router } from '@/test/mocks';
import { AccountPage } from './account-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, usePathname: () => '/tai-khoan' };
});

const user = { id: '1', email: 'lan@devmail.vn', name: 'Nguyễn Lan', role: 'JOB_SEEKER' as const, emailVerified: true };

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('AccountPage', () => {
  it('chưa đăng nhập: chuyển về trang đăng nhập', async () => {
    render(<AccountPage />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/dang-nhap'));
  });

  it('token hết hạn (401): xóa token, về trang đăng nhập', async () => {
    saveToken('old');
    vi.spyOn(authApi, 'me').mockRejectedValue(new ApiError(401, ['Unauthorized']));
    render(<AccountPage />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/dang-nhap'));
    expect(getToken()).toBeNull();
  });

  it('hiện họ tên và email của người dùng', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    render(<AccountPage />);
    expect(await screen.findByDisplayValue('Nguyễn Lan')).toBeInTheDocument();
    expect(screen.getByDisplayValue('lan@devmail.vn')).toHaveAttribute('readonly');
  });

  it('không có 2FA, phiên đăng nhập, tài khoản liên kết (ngoài phạm vi)', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    render(<AccountPage />);
    await screen.findByDisplayValue('Nguyễn Lan');
    expect(screen.queryByText(/2FA/)).toBeNull();
    expect(screen.queryByText(/Phiên đăng nhập/)).toBeNull();
    expect(screen.queryByText(/Tài khoản liên kết/)).toBeNull();
  });

  it('xóa toàn bộ dữ liệu luyện tập: hỏi xác nhận rồi mới gọi API', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    const del = vi.spyOn(authApi, 'deletePracticeData').mockResolvedValue(undefined);
    render(<AccountPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa dữ liệu luyện tập' }));

    const dialog = screen.getByRole('dialog', { name: 'Xóa toàn bộ dữ liệu luyện tập?' });
    expect(del).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa vĩnh viễn' }));
    expect(del).toHaveBeenCalledWith('tok');
    expect(await screen.findByRole('status')).toHaveTextContent('Đã xóa toàn bộ dữ liệu luyện tập');
  });

  it('xóa tài khoản: phải nhập lại mật khẩu; xong thì đăng xuất và về trang giới thiệu', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    const del = vi.spyOn(authApi, 'deleteAccount').mockResolvedValue(undefined);
    render(<AccountPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa tài khoản' }));

    const dialog = screen.getByRole('dialog', { name: 'Xóa tài khoản?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa vĩnh viễn' }));
    expect(within(dialog).getByLabelText('Nhập mật khẩu để xác nhận')).toHaveAccessibleDescription(
      'Vui lòng nhập mật khẩu',
    );
    expect(del).not.toHaveBeenCalled();

    await userEvent.type(within(dialog).getByLabelText('Nhập mật khẩu để xác nhận'), 'matkhau123');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa vĩnh viễn' }));
    expect(del).toHaveBeenCalledWith('tok', { password: 'matkhau123' });
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(getToken()).toBeNull();
  });

  it('hủy hộp xác nhận thì đóng, không gọi API', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    const del = vi.spyOn(authApi, 'deleteAccount');
    render(<AccountPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa tài khoản' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(del).not.toHaveBeenCalled();
  });

  it('đổi mật khẩu: nhập lại không khớp thì báo lỗi', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    render(<AccountPage />);
    await screen.findByDisplayValue('Nguyễn Lan');
    await userEvent.type(screen.getByLabelText('Mật khẩu hiện tại'), 'cu123456');
    await userEvent.type(screen.getByLabelText('Mật khẩu mới'), 'moi123456');
    await userEvent.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'khac12345');
    await userEvent.click(screen.getByRole('button', { name: 'Cập nhật mật khẩu' }));
    expect(screen.getByLabelText('Nhập lại mật khẩu mới')).toHaveAccessibleDescription('Mật khẩu nhập lại không khớp');
  });

  it('đăng xuất: xóa token, về trang đăng nhập', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    render(<AccountPage />);
    await screen.findByDisplayValue('Nguyễn Lan');
    await userEvent.click(screen.getAllByRole('button', { name: 'Đăng xuất' })[0]);
    expect(getToken()).toBeNull();
    expect(router.replace).toHaveBeenCalledWith('/dang-nhap');
  });

  it('xóa tài khoản sai mật khẩu (401): báo lỗi trong hộp, vẫn đăng nhập', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(user);
    vi.spyOn(authApi, 'deleteAccount').mockRejectedValue(new ApiError(401, ['Mật khẩu không đúng']));
    render(<AccountPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa tài khoản' }));
    const dialog = screen.getByRole('dialog', { name: 'Xóa tài khoản?' });
    await userEvent.type(within(dialog).getByLabelText('Nhập mật khẩu để xác nhận'), 'sai');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa vĩnh viễn' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Mật khẩu không đúng');
    expect(getToken()).toBe('tok');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
