import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, ApiError, type AdminReport } from '@/lib/api';
import { ReportView } from './report-page';

// specs/bao-cao-quan-tri (FR-47). "Hôm nay" giờ VN = 2026-12-16.
const NOW = new Date('2026-12-16T03:00:00Z');

function report(from: string, to: string): AdminReport {
  return {
    from,
    to,
    totals: { sessions: 12, completed: 9, completionRate: 75, aiCostUsd: 0.4567, activeUsers: 5 },
    days: [
      { day: from, sessions: 12, completed: 9, aiCostUsd: 0.4567, activeUsers: 5 },
    ],
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.spyOn(adminApi, 'report').mockImplementation((_t, from, to) => Promise.resolve(report(from, to)));
});
afterEach(() => vi.useRealTimers());

describe('ReportView (/quan-tri/bao-cao)', () => {
  it('mặc định 30 ngày qua; hiện 4 ô số', async () => {
    render(<ReportView token="tok" />);
    expect(adminApi.report).toHaveBeenCalledWith('tok', '2026-11-17', '2026-12-16');
    expect(await screen.findByText('75%')).toBeInTheDocument();
    const stats = screen.getByLabelText('Chỉ số tổng');
    for (const label of ['Số buổi', 'Tỷ lệ hoàn thành', 'Chi phí AI', 'Người hoạt động']) {
      expect(within(stats).getByText(label)).toBeInTheDocument();
    }
    expect(within(stats).getByText('9/12 buổi hoàn thành')).toBeInTheDocument();
  });

  it('đổi sang 7 ngày qua và Tháng này thì gọi lại API đúng khoảng', async () => {
    render(<ReportView token="tok" />);
    await screen.findByText('75%');
    await userEvent.click(screen.getByRole('radio', { name: '7 ngày qua' }));
    expect(adminApi.report).toHaveBeenLastCalledWith('tok', '2026-12-10', '2026-12-16');
    await userEvent.click(screen.getByRole('radio', { name: 'Tháng này' }));
    expect(adminApi.report).toHaveBeenLastCalledWith('tok', '2026-12-01', '2026-12-16');
  });

  it('Tự chọn: quá 366 ngày báo lỗi, không gọi API; hợp lệ thì gọi', async () => {
    render(<ReportView token="tok" />);
    await screen.findByText('75%');
    await userEvent.click(screen.getByRole('radio', { name: 'Tự chọn' }));
    const from = screen.getByLabelText('Từ ngày');
    const to = screen.getByLabelText('Đến ngày');
    await userEvent.clear(from);
    await userEvent.type(from, '2025-12-01');
    await userEvent.clear(to);
    await userEvent.type(to, '2026-12-16');
    vi.mocked(adminApi.report).mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Xem' }));
    expect(await screen.findByText('Khoảng tối đa 366 ngày.')).toBeInTheDocument();
    expect(adminApi.report).not.toHaveBeenCalled();

    await userEvent.clear(from);
    await userEvent.type(from, '2026-10-01');
    await userEvent.click(screen.getByRole('button', { name: 'Xem' }));
    expect(adminApi.report).toHaveBeenLastCalledWith('tok', '2026-10-01', '2026-12-16');
  });

  it('Xuất CSV tải file tên theo khoảng', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<ReportView token="tok" />);
    await screen.findByText('75%');
    await userEvent.click(screen.getByRole('button', { name: /Xuất CSV/ }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const anchor = click.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(anchor.download).toBe('bao-cao-2026-11-17-2026-12-16.csv');
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:x'));
  });

  it('lỗi API hiện câu của server', async () => {
    vi.mocked(adminApi.report).mockRejectedValue(new ApiError(400, ['Khoảng tối đa 366 ngày.']));
    render(<ReportView token="tok" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Khoảng tối đa 366 ngày.');
  });
});
