import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, twoFactorApi } from '@/lib/api';
import { TwoFactorSetup } from './two-factor-setup';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,QR') } }));

const seeker = { id: '1', email: 'lan@devmail.vn', name: 'Lan', role: 'JOB_SEEKER' as const, emailVerified: true, twoFactorEnabled: false };
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const CODES = ['AAAA-BBBB', 'CCCC-DDDD', 'EEEE-FFFF', 'GGGG-HHHH', 'JJJJ-KKKK', 'LLLL-MMMM', 'NNNN-PPPP', 'QQQQ-RRRR', 'SSSS-TTTT', 'UUUU-VVVV'];

beforeEach(() => {
  vi.restoreAllMocks();
});

function mockSetup() {
  return vi.spyOn(twoFactorApi, 'setup').mockResolvedValue({ secret: SECRET, otpauthUrl: `otpauth://totp/x?secret=${SECRET}` });
}

describe('TwoFactorSetup (FR-37, màn 6)', () => {
  it('bước 1: lấy khóa, hiện mã QR và khóa nhập tay chia nhóm 4 ký tự', async () => {
    const setup = mockSetup();
    render(<TwoFactorSetup token="tok" user={seeker} />);
    expect(await screen.findByRole('img', { name: 'Mã QR để quét bằng ứng dụng xác thực' })).toHaveAttribute('src', 'data:image/png;base64,QR');
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    expect(setup).toHaveBeenCalledWith('tok');
    expect(screen.getByRole('heading', { name: 'Quét mã QR' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nhập mã 6 số' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Mã dự phòng' })).toBeNull();
  });

  it('mã sai: hiện lỗi, chưa có mã dự phòng', async () => {
    mockSetup();
    vi.spyOn(twoFactorApi, 'enable').mockRejectedValue(new ApiError(400, ['Mã xác thực không đúng']));
    render(<TwoFactorSetup token="tok" user={seeker} />);
    await screen.findByRole('img', { name: 'Mã QR để quét bằng ứng dụng xác thực' });
    await userEvent.type(screen.getByLabelText('Mã xác thực 6 số'), '000000');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận mã' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Mã xác thực không đúng');
    expect(screen.queryByRole('list', { name: 'Mã dự phòng' })).toBeNull();
  });

  it('mã đúng: hiện 10 mã dự phòng, nút Sao chép/Tải xuống, link Xong về Tài khoản', async () => {
    mockSetup();
    const enable = vi.spyOn(twoFactorApi, 'enable').mockResolvedValue({ backupCodes: CODES });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<TwoFactorSetup token="tok" user={seeker} />);
    await screen.findByRole('img', { name: 'Mã QR để quét bằng ứng dụng xác thực' });
    await userEvent.type(screen.getByLabelText('Mã xác thực 6 số'), '123456');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận mã' }));

    expect(enable).toHaveBeenCalledWith('tok', '123456');
    const list = await screen.findByRole('list', { name: 'Mã dự phòng' });
    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual(CODES);
    expect(screen.getByRole('status')).toHaveTextContent('Đã bật xác thực 2 lớp');
    await userEvent.click(screen.getByRole('button', { name: 'Sao chép' }));
    expect(writeText).toHaveBeenCalledWith(CODES.join('\n'));
    expect(screen.getByRole('button', { name: 'Tải xuống' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xong' })).toHaveAttribute('href', '/tai-khoan');
    // Xác nhận xong thì không cho nhập mã nữa.
    expect(screen.queryByRole('button', { name: 'Xác nhận mã' })).toBeNull();
  });

  it('đã bật rồi: báo đang bật, không tạo khóa mới', () => {
    const setup = mockSetup();
    render(<TwoFactorSetup token="tok" user={{ ...seeker, twoFactorEnabled: true }} />);
    expect(screen.getByText('Xác thực 2 lớp đang bật.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Về trang Tài khoản' })).toHaveAttribute('href', '/tai-khoan');
    expect(setup).not.toHaveBeenCalled();
  });

  it('quản trị viên chưa bật: có dòng nhắc bắt buộc', async () => {
    mockSetup();
    render(<TwoFactorSetup token="tok" user={{ ...seeker, role: 'ADMIN' }} />);
    expect(screen.getByText('Tài khoản quản trị phải bật xác thực 2 lớp trước khi vào trang quản trị.')).toBeInTheDocument();
    await screen.findByRole('img', { name: 'Mã QR để quét bằng ứng dụng xác thực' });
  });

  it('lấy khóa lỗi: báo lỗi', async () => {
    vi.spyOn(twoFactorApi, 'setup').mockRejectedValue(new ApiError(500, ['Lỗi máy chủ']));
    render(<TwoFactorSetup token="tok" user={seeker} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Lỗi máy chủ');
  });
});
