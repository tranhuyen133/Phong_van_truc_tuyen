import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, twoFactorApi } from '@/lib/api';
import { TwoFactorSection } from './two-factor-section';

const user = { id: '1', email: 'lan@devmail.vn', name: 'Lan', role: 'JOB_SEEKER' as const, emailVerified: true, twoFactorEnabled: false };

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('TwoFactorSection trên trang Tài khoản (FR-37)', () => {
  it('chưa bật: trạng thái Đang tắt, link bật tới /tai-khoan/2fa', () => {
    render(<TwoFactorSection token="tok" user={user} onChanged={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Xác thực 2 lớp' })).toBeInTheDocument();
    expect(screen.getByText('Đang tắt')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bật xác thực 2 lớp' })).toHaveAttribute('href', '/tai-khoan/2fa');
  });

  it('đã bật: Đang bật; bấm Tắt mới hiện form; điền đủ thì gọi API và báo trang cha', async () => {
    const disable = vi.spyOn(twoFactorApi, 'disable').mockResolvedValue(undefined);
    const onChanged = vi.fn();
    render(<TwoFactorSection token="tok" user={{ ...user, twoFactorEnabled: true }} onChanged={onChanged} />);
    expect(screen.getByText('Đang bật')).toBeInTheDocument();
    expect(screen.queryByLabelText('Mật khẩu')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Tắt xác thực 2 lớp' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận tắt' }));
    expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Vui lòng nhập mật khẩu');
    expect(screen.getByLabelText('Mã 6 số hoặc mã dự phòng')).toHaveAccessibleDescription('Nhập mã xác thực');
    expect(disable).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.type(screen.getByLabelText('Mã 6 số hoặc mã dự phòng'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận tắt' }));
    expect(disable).toHaveBeenCalledWith('tok', { password: 'matkhau123', code: '123456' });
    expect(onChanged).toHaveBeenCalledWith({ ...user, twoFactorEnabled: false });
  });

  it('sai mật khẩu hoặc mã: hiện câu báo, không báo trang cha', async () => {
    vi.spyOn(twoFactorApi, 'disable').mockRejectedValue(new ApiError(401, ['Mã xác thực không đúng']));
    const onChanged = vi.fn();
    render(<TwoFactorSection token="tok" user={{ ...user, twoFactorEnabled: true }} onChanged={onChanged} />);
    await userEvent.click(screen.getByRole('button', { name: 'Tắt xác thực 2 lớp' }));
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'matkhau123');
    await userEvent.type(screen.getByLabelText('Mã 6 số hoặc mã dự phòng'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận tắt' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Mã xác thực không đúng');
    expect(onChanged).not.toHaveBeenCalled();
  });

  it('bấm Hủy thì đóng form', async () => {
    render(<TwoFactorSection token="tok" user={{ ...user, twoFactorEnabled: true }} onChanged={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Tắt xác thực 2 lớp' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByLabelText('Mật khẩu')).toBeNull();
  });
});
