import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, adminApi, authApi, type UsageReport } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router } from '@/test/mocks';
import { AdminPage } from './admin-page';
import { ordersReport } from './billing-fixtures';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, usePathname: () => '/quan-tri' };
});

const admin = { id: '9', email: 'admin@demo.vn', name: 'Quản trị', role: 'ADMIN' as const, emailVerified: true };

function report(over: Partial<UsageReport> = {}): UsageReport {
  return {
    month: '2026-12',
    budgetUsd: 20,
    spentUsd: 3.412345,
    percent: 17.1,
    aiEnabled: true,
    byPurpose: [
      { purpose: 'TURN', spentUsd: 0.41, calls: 812 },
      { purpose: 'FEEDBACK', spentUsd: 3.002345, calls: 74 },
    ],
    sessionsByDay: [
      { day: '2026-12-01', count: 4 },
      { day: '2026-12-02', count: 0 },
      { day: '2026-12-03', count: 7 },
    ],
    ...over,
  };
}

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(admin);
  vi.spyOn(adminApi, 'orders').mockResolvedValue(ordersReport());
});

describe('AdminPage /quan-tri (spec quan-tri-chi-phi)', () => {
  it('hiện chi phí tháng so với trần, chia theo mục đích, trạng thái AI', async () => {
    vi.spyOn(adminApi, 'usage').mockResolvedValue(report());
    render(<AdminPage />);
    expect(await screen.findByText('3,41 / 20 USD')).toBeInTheDocument();
    expect(screen.getByText('17,1%')).toBeInTheDocument();
    expect(screen.getByText('Lượt hỏi')).toBeInTheDocument();
    expect(screen.getByText('Chấm buổi')).toBeInTheDocument();
    expect(screen.getByText('812 lời gọi')).toBeInTheDocument();
    expect(screen.getByText('AI đang bật')).toBeInTheDocument();
  });

  it('biểu đồ: mỗi ngày một cột có nhãn đọc được, tổng số buổi trong tháng', async () => {
    vi.spyOn(adminApi, 'usage').mockResolvedValue(report());
    render(<AdminPage />);
    const chart = await screen.findByRole('list', { name: 'Số buổi theo ngày' });
    expect(within(chart).getAllByRole('listitem')).toHaveLength(3);
    expect(within(chart).getByLabelText('03/12: 7 buổi')).toBeInTheDocument();
    expect(screen.getByText('11 buổi trong tháng')).toBeInTheDocument();
  });

  it('thanh chi phí đổi màu: dưới 80% bình thường, từ 80% cảnh báo, từ 100% báo lỗi kèm câu đã chạm trần', async () => {
    const usage = vi.spyOn(adminApi, 'usage').mockResolvedValue(report({ percent: 79.9 }));
    const { unmount } = render(<AdminPage />);
    expect(await screen.findByRole('progressbar')).toHaveAttribute('data-tone', 'normal');
    unmount();

    usage.mockResolvedValue(report({ percent: 80 }));
    const second = render(<AdminPage />);
    expect(await screen.findByRole('progressbar')).toHaveAttribute('data-tone', 'warning');
    second.unmount();

    usage.mockResolvedValue(report({ percent: 100, spentUsd: 20 }));
    render(<AdminPage />);
    expect(await screen.findByRole('progressbar')).toHaveAttribute('data-tone', 'error');
    expect(screen.getByText(/Đã chạm trần/)).toBeInTheDocument();
  });

  it('đổi tháng: gọi lại API với tháng đã chọn', async () => {
    const usage = vi.spyOn(adminApi, 'usage').mockResolvedValue(report());
    render(<AdminPage />);
    await screen.findByText('3,41 / 20 USD');
    const select = screen.getByLabelText('Tháng');
    const options = within(select).getAllByRole('option');
    expect(options).toHaveLength(12);
    await userEvent.selectOptions(select, options[1]);
    await vi.waitFor(() => expect(usage).toHaveBeenLastCalledWith('tok', (options[1] as HTMLOptionElement).value));
  });

  it('tháng không có buổi nào: câu báo trống thay cho biểu đồ', async () => {
    vi.spyOn(adminApi, 'usage').mockResolvedValue(
      report({ sessionsByDay: [{ day: '2026-12-01', count: 0 }], spentUsd: 0, percent: 0 }),
    );
    render(<AdminPage />);
    expect(await screen.findByText('Chưa có buổi nào trong tháng này.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Số buổi theo ngày' })).toBeNull();
  });

  it('lỗi: báo lỗi và nút thử lại gọi lại API', async () => {
    const usage = vi
      .spyOn(adminApi, 'usage')
      .mockRejectedValueOnce(new ApiError(500, ['Đã có lỗi xảy ra. Vui lòng thử lại.']))
      .mockResolvedValueOnce(report());
    render(<AdminPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('3,41 / 20 USD')).toBeInTheDocument();
    expect(usage).toHaveBeenCalledTimes(2);
  });

  it('người tìm việc mở /quan-tri → về /trang-chu, không gọi API quản trị', async () => {
    vi.spyOn(authApi, 'me').mockResolvedValue({ ...admin, role: 'JOB_SEEKER' });
    const usage = vi.spyOn(adminApi, 'usage');
    render(<AdminPage />);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/trang-chu'));
    expect(usage).not.toHaveBeenCalled();
  });
});

describe('AdminPage: thẻ Doanh thu (spec quan-tri-don)', () => {
  it('doanh thu và số đơn đã trả của tháng đang chọn, cạnh chi phí AI; link "Xem đơn" kèm tháng; menu có Thanh toán', async () => {
    vi.spyOn(adminApi, 'usage').mockImplementation(async (_t, m) => report({ month: m ?? '2026-12' }));
    const orders = vi.spyOn(adminApi, 'orders').mockImplementation(async (_t, m) =>
      ordersReport({ month: m ?? '2026-12', revenueVnd: m === '2026-11' ? 99000 : 198000, paidCount: m === '2026-11' ? 1 : 2 }),
    );
    render(<AdminPage />);
    const card = await screen.findByRole('region', { name: 'Doanh thu tháng 12/2026' });
    expect(within(card).getByText('198.000 đ')).toBeInTheDocument();
    expect(within(card).getByText(/2 đơn đã thanh toán/)).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Xem đơn' })).toHaveAttribute('href', '/quan-tri/thanh-toan?thang=2026-12');
    expect(screen.getAllByRole('link', { name: /Thanh toán/ }).length).toBeGreaterThan(0);

    await userEvent.selectOptions(screen.getByLabelText('Tháng'), '2026-11');
    const nov = await screen.findByRole('region', { name: 'Doanh thu tháng 11/2026' });
    expect(within(nov).getByText('99.000 đ')).toBeInTheDocument();
    expect(orders).toHaveBeenLastCalledWith('tok', '2026-11');
  });

  it('tải doanh thu lỗi: ẩn thẻ, phần chi phí vẫn hiện', async () => {
    vi.spyOn(adminApi, 'usage').mockResolvedValue(report());
    vi.spyOn(adminApi, 'orders').mockRejectedValue(new ApiError(500, ['lỗi']));
    render(<AdminPage />);
    expect(await screen.findByText('3,41 / 20 USD')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Doanh thu/ })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});


describe('AdminPage: lối vào báo cáo (FR-47)', () => {
  it('có liên kết "Báo cáo theo khoảng ngày" tới /quan-tri/bao-cao', async () => {
    vi.spyOn(adminApi, 'usage').mockResolvedValue(report());
    render(<AdminPage />);
    expect(await screen.findByRole('link', { name: /Báo cáo theo khoảng ngày/ })).toHaveAttribute('href', '/quan-tri/bao-cao');
  });
});
