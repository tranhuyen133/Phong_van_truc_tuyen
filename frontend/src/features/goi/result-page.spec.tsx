import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, billingApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, setSearchParams } from '@/test/mocks';
import { me, orderStatus, PRO_UNTIL } from './fixtures';
import { ResultPage } from './result-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/goi/ket-qua' };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
});

afterEach(() => vi.useRealTimers());

/** Chạy hết promise đang chờ (fake timers không tự chạy microtask của fetch giả). */
const flush = () => act(async () => {});

describe('ResultPage (/goi/ket-qua)', () => {
  it('đã PAID: báo kích hoạt Pro kèm hạn dùng, có đường về luyện tập', async () => {
    vi.spyOn(billingApi, 'order').mockResolvedValue(orderStatus({ status: 'PAID', paidAt: PRO_UNTIL, proUntil: PRO_UNTIL }));
    setSearchParams('ma=123');
    render(<ResultPage />);
    expect(await screen.findByText(/Đã kích hoạt Pro đến 20\/12\/2026/)).toBeInTheDocument();
    // Đối chiếu Stitch #23: khối chi tiết giao dịch và hai nút.
    const details = screen.getByRole('list', { name: 'Chi tiết thanh toán' });
    expect(within(details).getByText('123')).toBeInTheDocument();
    expect(within(details).getByText('Pro 30 ngày')).toBeInTheDocument();
    expect(within(details).getByText('99.000 đ')).toBeInTheDocument();
    expect(within(details).getByText('Chuyển khoản QR (payOS)')).toBeInTheDocument();
    expect(within(details).getByText('20/12/2026')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bắt đầu buổi luyện mới' })).toHaveAttribute('href', '/luyen-tap/thiet-lap');
    expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/trang-chu');
  });

  it('tiêu đề "Thanh toán thành công" chỉ khi đơn đã PAID; trang không có thanh bên', async () => {
    const order = vi.spyOn(billingApi, 'order').mockResolvedValue(orderStatus({ status: 'PAID', proUntil: PRO_UNTIL }));
    setSearchParams('ma=123');
    const paid = render(<ResultPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Thanh toán thành công' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Điều hướng chính' })).toBeNull();
    paid.unmount();
    order.mockResolvedValue(orderStatus());
    render(<ResultPage />);
    expect(await screen.findByText(/Đang xác nhận thanh toán/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Kết quả thanh toán' })).toBeInTheDocument();
    expect(screen.queryByText('Thanh toán thành công')).toBeNull();
  });

  it('chưa có webhook: "Đang xác nhận", hỏi lại mỗi 2 giây cho tới khi PAID', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const order = vi
      .spyOn(billingApi, 'order')
      .mockResolvedValueOnce(orderStatus())
      .mockResolvedValueOnce(orderStatus())
      .mockResolvedValue(orderStatus({ status: 'PAID', proUntil: PRO_UNTIL }));
    setSearchParams('ma=123');
    render(<ResultPage />);
    expect(await screen.findByText(/Đang xác nhận thanh toán/)).toBeInTheDocument();
    // Hẹn giờ hỏi lại chỉ được đặt sau khi lần hỏi trước có kết quả: chờ từng lần rồi mới tua đồng hồ
    // (tua sớm thì hụt một nhịp; trước đây test chỉ xanh khi module đã nạp sẵn).
    await vi.waitFor(() => expect(order).toHaveBeenCalledTimes(1));
    await act(async () => vi.advanceTimersByTime(2000));
    await vi.waitFor(() => expect(order).toHaveBeenCalledTimes(2));
    await act(async () => vi.advanceTimersByTime(2000));
    expect(await screen.findByText(/Đã kích hoạt Pro/)).toBeInTheDocument();
    expect(order).toHaveBeenCalledTimes(3);
    expect(order).toHaveBeenCalledWith('tok', '123');
  });

  it('quá 60 giây vẫn PENDING: dừng hỏi, báo chưa nhận được xác nhận kèm mã đơn', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const order = vi.spyOn(billingApi, 'order').mockResolvedValue(orderStatus());
    setSearchParams('ma=123');
    render(<ResultPage />);
    await screen.findByText(/Đang xác nhận thanh toán/);
    for (let i = 0; i < 31; i++) {
      await act(async () => vi.advanceTimersByTime(2000));
      await flush();
    }
    expect(await screen.findByText(/Chưa nhận được xác nhận/)).toBeInTheDocument();
    expect(screen.getByText(/123/)).toBeInTheDocument();
    const calls = order.mock.calls.length;
    await act(async () => vi.advanceTimersByTime(10_000));
    expect(order.mock.calls.length).toBe(calls);
  });

  it('huy=1: gọi hủy đơn, báo đã hủy, có nút quay lại trang Gói', async () => {
    const cancel = vi.spyOn(billingApi, 'cancel').mockResolvedValue(orderStatus({ status: 'CANCELLED' }));
    setSearchParams('ma=123&huy=1');
    render(<ResultPage />);
    expect(await screen.findByText(/Bạn đã hủy thanh toán/)).toBeInTheDocument();
    expect(cancel).toHaveBeenCalledWith('tok', '123');
    expect(screen.getByRole('link', { name: 'Về trang Gói' })).toHaveAttribute('href', '/goi');
  });

  it('lệch số tiền: báo liên hệ hỗ trợ kèm mã đơn', async () => {
    vi.spyOn(billingApi, 'order').mockResolvedValue(orderStatus({ status: 'AMOUNT_MISMATCH' }));
    setSearchParams('ma=123');
    render(<ResultPage />);
    expect(await screen.findByText(/Số tiền chuyển không khớp/)).toBeInTheDocument();
  });

  it('thiếu mã hoặc đơn không có: báo không tìm thấy đơn', async () => {
    vi.spyOn(billingApi, 'order').mockRejectedValue(new ApiError(404, ['Không tìm thấy đơn.']));
    setSearchParams('ma=999');
    render(<ResultPage />);
    expect(await screen.findByText(/Không tìm thấy đơn/)).toBeInTheDocument();
  });
});
