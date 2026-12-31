import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, adminApi, authApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setSearchParams } from '@/test/mocks';
import { BillingAdminPage } from './billing-admin-page';
import { admin, order, ordersReport } from './billing-fixtures';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return {
    useRouter: () => m.router,
    useSearchParams: () => m.searchParams,
    usePathname: () => '/quan-tri/thanh-toan',
  };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(admin);
});

const rows = () => within(screen.getByRole('table', { name: 'Đơn trong tháng' })).getAllByRole('row').slice(1);

describe('BillingAdminPage /quan-tri/thanh-toan (spec quan-tri-don)', () => {
  it('tóm tắt doanh thu, số đơn đã trả, đếm theo trạng thái; bảng đủ cột; menu Thanh toán đang sáng', async () => {
    const orders = vi.spyOn(adminApi, 'orders').mockResolvedValue(ordersReport());
    render(<BillingAdminPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Thanh toán' })).toBeInTheDocument();
    const summary = await screen.findByRole('region', { name: 'Tóm tắt tháng 12/2026' });
    expect(within(summary).getByText('198.000 đ')).toBeInTheDocument();
    expect(within(summary).getByText(/2 đơn đã thanh toán/)).toBeInTheDocument();
    expect(within(summary).getByText(/tính theo ngày trả/)).toBeInTheDocument();
    expect(orders).toHaveBeenCalledWith('tok', undefined);
    expect(rows()).toHaveLength(4);
    expect(rows()[0]).toHaveTextContent('1765800000123');
    expect(rows()[0]).toHaveTextContent('10/12/2026');
    expect(rows()[0]).toHaveTextContent('Pro 30 ngày');
    expect(rows()[0]).toHaveTextContent('99.000 đ');
    expect(rows()[0]).toHaveTextContent('Đã thanh toán');
    // Bộ lọc có số đơn từng trạng thái.
    expect(screen.getByRole('option', { name: 'Chờ thanh toán (1)' })).toBeInTheDocument();
    screen.getAllByRole('link', { name: /Thanh toán/ }).forEach((l) => expect(l).toHaveAttribute('aria-current', 'page'));
  });

  it('lọc trạng thái và tìm mã đơn chỉ lọc ở trình duyệt, không gọi lại API', async () => {
    const orders = vi.spyOn(adminApi, 'orders').mockResolvedValue(ordersReport());
    render(<BillingAdminPage />);
    await screen.findByRole('table', { name: 'Đơn trong tháng' });
    await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), 'PENDING');
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('1765800000789');
    await userEvent.selectOptions(screen.getByLabelText('Trạng thái'), '');
    await userEvent.type(screen.getByLabelText('Tìm mã đơn'), '456');
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent('1765800000456');
    await userEvent.type(screen.getByLabelText('Tìm mã đơn'), '000');
    expect(screen.getByText('Không có đơn nào khớp.')).toBeInTheDocument();
    expect(orders).toHaveBeenCalledTimes(1);
  });

  it('đổi tháng: tải lại đơn của tháng đó; ?thang= mở đúng tháng', async () => {
    setSearchParams('thang=2026-11');
    const orders = vi
      .spyOn(adminApi, 'orders')
      .mockImplementation(async (_t, m) => ordersReport({ month: m ?? '2026-12', orders: [], revenueVnd: 0, paidCount: 0 }));
    render(<BillingAdminPage />);
    expect(await screen.findByRole('region', { name: 'Tóm tắt tháng 11/2026' })).toBeInTheDocument();
    expect(orders).toHaveBeenCalledWith('tok', '2026-11');
    expect(screen.getByText('Tháng này chưa có đơn nào.')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Tháng'), '2026-10');
    expect(await screen.findByRole('region', { name: 'Tóm tắt tháng 10/2026' })).toBeInTheDocument();
    expect(orders).toHaveBeenLastCalledWith('tok', '2026-10');
  });

  it('đơn lệch tiền: nhãn đỏ và dòng "Cần xử lý tay"; chạm 500 đơn thì cảnh báo', async () => {
    const many = Array.from({ length: 500 }, (_, i) => order({ orderCode: 1000 + i }));
    many[0] = order({ orderCode: 42, status: 'AMOUNT_MISMATCH', paidAt: null });
    vi.spyOn(adminApi, 'orders').mockResolvedValue(ordersReport({ orders: many }));
    render(<BillingAdminPage />);
    const summary = await screen.findByRole('region', { name: 'Tóm tắt tháng 12/2026' });
    expect(within(summary).getByText(/Cần xử lý tay: 1 đơn lệch số tiền/)).toBeInTheDocument();
    expect(screen.getByText(/Chỉ hiện 500 đơn mới nhất/)).toBeInTheDocument();
  });

  it('lỗi tải: báo lỗi, có nút thử lại', async () => {
    const orders = vi
      .spyOn(adminApi, 'orders')
      .mockRejectedValueOnce(new ApiError(500, ['Đã có lỗi xảy ra.']))
      .mockResolvedValue(ordersReport());
    render(<BillingAdminPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra.');
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('table', { name: 'Đơn trong tháng' })).toBeInTheDocument();
    expect(orders).toHaveBeenCalledTimes(2);
  });

  it('người tìm việc mở trang: về /trang-chu', async () => {
    vi.spyOn(authApi, 'me').mockResolvedValue({ ...admin, role: 'JOB_SEEKER' });
    const orders = vi.spyOn(adminApi, 'orders');
    render(<BillingAdminPage />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/trang-chu'));
    expect(orders).not.toHaveBeenCalled();
  });

  it('trang không hiện email hay tên người mua', async () => {
    vi.spyOn(adminApi, 'orders').mockResolvedValue(ordersReport());
    render(<BillingAdminPage />);
    await screen.findByRole('table', { name: 'Đơn trong tháng' });
    expect(screen.getByRole('table', { name: 'Đơn trong tháng' })).not.toHaveTextContent('@');
  });
});

describe('Cấp Pro thủ công', () => {
  const form = () => screen.getByRole('region', { name: 'Cấp Pro thủ công' });

  beforeEach(() => {
    vi.spyOn(adminApi, 'orders').mockResolvedValue(ordersReport());
  });

  it('thiếu hoặc sai trường: báo lỗi tại trường, không gọi API', async () => {
    const grant = vi.spyOn(adminApi, 'grantPro');
    render(<BillingAdminPage />);
    await screen.findByRole('region', { name: 'Cấp Pro thủ công' });
    await userEvent.clear(within(form()).getByLabelText('Số ngày'));
    await userEvent.type(within(form()).getByLabelText('Số ngày'), '400');
    await userEvent.click(within(form()).getByRole('button', { name: 'Cấp Pro' }));
    expect(within(form()).getByText('Nhập email.')).toBeInTheDocument();
    expect(within(form()).getByText('Số ngày từ 1 đến 365.')).toBeInTheDocument();
    expect(within(form()).getByText('Lý do từ 3 đến 300 ký tự.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(grant).not.toHaveBeenCalled();
  });

  it('hợp lệ: hộp thoại xác nhận → gọi API → báo hạn Pro mới, xóa form', async () => {
    const grant = vi.spyOn(adminApi, 'grantPro').mockResolvedValue({ proUntil: '2027-01-15T08:00:00.000Z' });
    render(<BillingAdminPage />);
    await screen.findByRole('region', { name: 'Cấp Pro thủ công' });
    await userEvent.type(within(form()).getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.type(within(form()).getByLabelText('Lý do'), 'Hoàn tiền tay đơn 42');
    await userEvent.click(within(form()).getByRole('button', { name: 'Cấp Pro' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cấp 30 ngày Pro cho lan@devmail.vn?' });
    expect(grant).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cấp Pro' }));
    expect(grant).toHaveBeenCalledWith('tok', { email: 'lan@devmail.vn', days: 30, reason: 'Hoàn tiền tay đơn 42' });
    expect(await within(form()).findByText('Đã cấp. Pro đến 15/01/2027.')).toBeInTheDocument();
    expect(within(form()).getByLabelText('Email')).toHaveValue('');
    expect(within(form()).getByLabelText('Lý do')).toHaveValue('');
  });

  it('hủy ở hộp thoại: không gọi API', async () => {
    const grant = vi.spyOn(adminApi, 'grantPro');
    render(<BillingAdminPage />);
    await screen.findByRole('region', { name: 'Cấp Pro thủ công' });
    await userEvent.type(within(form()).getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.type(within(form()).getByLabelText('Lý do'), 'Tặng');
    await userEvent.click(within(form()).getByRole('button', { name: 'Cấp Pro' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(grant).not.toHaveBeenCalled();
  });

  it('404: báo không tìm thấy tài khoản, giữ nguyên form', async () => {
    vi.spyOn(adminApi, 'grantPro').mockRejectedValue(new ApiError(404, ['Không tìm thấy tài khoản có email này.']));
    render(<BillingAdminPage />);
    await screen.findByRole('region', { name: 'Cấp Pro thủ công' });
    await userEvent.type(within(form()).getByLabelText('Email'), 'khong@co.vn');
    await userEvent.type(within(form()).getByLabelText('Lý do'), 'Tặng');
    await userEvent.click(within(form()).getByRole('button', { name: 'Cấp Pro' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cấp Pro' }));
    expect(await within(form()).findByText('Không tìm thấy tài khoản có email này.')).toBeInTheDocument();
    expect(within(form()).getByLabelText('Email')).toHaveValue('khong@co.vn');
  });
});
