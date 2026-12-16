import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { TwoFactorStep } from './two-factor-step';

const user = { id: '1', email: 'lan@devmail.vn', name: 'Lan', role: 'JOB_SEEKER' as const, emailVerified: true, twoFactorEnabled: true };

beforeEach(() => {
  vi.restoreAllMocks();
});

function setup() {
  const onDone = vi.fn();
  const onBack = vi.fn();
  render(<TwoFactorStep ticket="ve" email="lan@devmail.vn" onDone={onDone} onBack={onBack} />);
  return { onDone, onBack };
}

describe('TwoFactorStep (FR-37, màn 7)', () => {
  it('hiện tiêu đề, email, ô mã 6 số và thời gian mã còn lại', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Nhập mã xác thực 2 lớp' })).toBeInTheDocument();
    expect(screen.getByText('lan@devmail.vn')).toBeInTheDocument();
    const input = screen.getByLabelText('Mã 6 số từ ứng dụng xác thực');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(input).toHaveAttribute('autocomplete', 'one-time-code');
    expect(screen.getByText(/Mã hiện tại đổi sau \d+ giây/)).toBeInTheDocument();
  });

  it('mã không đủ 6 chữ số: báo lỗi, không gọi API', async () => {
    const call = vi.spyOn(authApi, 'loginTwoFactor');
    setup();
    await userEvent.type(screen.getByLabelText('Mã 6 số từ ứng dụng xác thực'), '12a');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(screen.getByLabelText('Mã 6 số từ ứng dụng xác thực')).toHaveAccessibleDescription('Mã gồm 6 chữ số');
    expect(call).not.toHaveBeenCalled();
  });

  it('mã đúng: gửi vé + mã (bỏ khoảng trắng), báo kết quả cho form đăng nhập', async () => {
    const call = vi.spyOn(authApi, 'loginTwoFactor').mockResolvedValue({ accessToken: 'tok', user });
    const { onDone } = setup();
    await userEvent.type(screen.getByLabelText('Mã 6 số từ ứng dụng xác thực'), '123 456');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(call).toHaveBeenCalledWith({ ticket: 've', code: '123456' });
    expect(onDone).toHaveBeenCalledWith({ accessToken: 'tok', user });
  });

  it('dùng mã dự phòng: đổi ô nhập, gửi backupCode; bấm lại thì về mã 6 số', async () => {
    const call = vi.spyOn(authApi, 'loginTwoFactor').mockResolvedValue({ accessToken: 'tok', user });
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Dùng mã dự phòng' }));
    expect(screen.queryByLabelText('Mã 6 số từ ứng dụng xác thực')).toBeNull();
    await userEvent.type(screen.getByLabelText('Mã dự phòng'), 'ABCD-EFGH');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(call).toHaveBeenCalledWith({ ticket: 've', backupCode: 'ABCD-EFGH' });

    await userEvent.click(screen.getByRole('button', { name: 'Dùng mã từ ứng dụng' }));
    expect(screen.getByLabelText('Mã 6 số từ ứng dụng xác thực')).toBeInTheDocument();
  });

  it('sai mã hoặc bị khóa: hiện câu báo của backend, không báo xong', async () => {
    vi.spyOn(authApi, 'loginTwoFactor').mockRejectedValueOnce(new ApiError(401, ['Mã xác thực không đúng']));
    const { onDone } = setup();
    await userEvent.type(screen.getByLabelText('Mã 6 số từ ứng dụng xác thực'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Mã xác thực không đúng');
    expect(screen.getByLabelText('Mã 6 số từ ứng dụng xác thực')).toHaveAttribute('aria-invalid', 'true');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('"Quay lại đăng nhập" gọi onBack', async () => {
    const { onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Quay lại đăng nhập' }));
    expect(onBack).toHaveBeenCalled();
  });
});
