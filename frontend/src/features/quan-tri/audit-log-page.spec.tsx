import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, ApiError, type AuditLogEntry } from '@/lib/api';
import * as download from '@/lib/download';
import { AuditLogView } from './audit-log-page';

const ADMIN = { id: 'a1', name: 'Trần Minh' };

function entry(over: Partial<AuditLogEntry> = {}): AuditLogEntry {
  return {
    id: 'e1',
    action: 'PRO_GRANT',
    targetType: 'USER',
    targetId: '3f2a1b9c-1111-4222-8333-444455556666',
    createdAt: '2026-12-15T17:05:00.000Z',
    actor: ADMIN,
    ...over,
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(adminApi, 'auditActors').mockResolvedValue([ADMIN, { id: 'a2', name: 'Lê Hoàng Phúc' }]);
});

describe('AuditLogView (/quan-tri/nhat-ky, FR-46)', () => {
  it('tải 30 ngày gần nhất; mỗi dòng có thời gian (giờ VN), người làm, thao tác, đối tượng; không có email', async () => {
    const list = vi.spyOn(adminApi, 'auditLogs').mockResolvedValue({ items: [entry(), entry({ id: 'e2', actor: null })], nextCursor: null });
    render(<AuditLogView token="tok" />);
    const rows = await screen.findAllByRole('row');
    expect(list).toHaveBeenCalledWith('tok', { from: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), to: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    const first = rows.find((r) => within(r).queryByText('16/12/2026 00:05') && within(r).queryByText('Trần Minh'));
    expect(first).toBeDefined();
    expect(within(first!).getByText('Cấp Pro')).toBeInTheDocument();
    expect(within(first!).getByText('Người dùng · 3f2a1b9c')).toBeInTheDocument();
    expect(screen.getByText('Tài khoản đã xóa')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/@/);
  });

  it('nằm trong khung Cài đặt: menu con sáng mục Nhật ký thao tác', async () => {
    vi.spyOn(adminApi, 'auditLogs').mockResolvedValue({ items: [], nextCursor: null });
    render(<AuditLogView token="tok" />);
    const menu = screen.getByRole('navigation', { name: 'Mục cài đặt' });
    expect(within(menu).getByRole('link', { name: 'Nhật ký thao tác' })).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByText(/Chưa có thao tác nào/)).toBeInTheDocument();
  });

  it('đổi loại thao tác và ngày → tải lại với bộ lọc mới', async () => {
    const list = vi.spyOn(adminApi, 'auditLogs').mockResolvedValue({ items: [], nextCursor: null });
    render(<AuditLogView token="tok" />);
    await screen.findByText('Chưa có thao tác nào trong khoảng này.');
    await userEvent.selectOptions(screen.getByLabelText('Loại thao tác'), 'TRACK_UPDATE');
    await userEvent.selectOptions(screen.getByLabelText('Khoảng ngày'), 'Tùy chọn');
    const from = screen.getByLabelText('Từ ngày');
    await userEvent.clear(from);
    await userEvent.type(from, '2026-12-01');
    const last = list.mock.calls.at(-1);
    expect(last?.[1]).toEqual({ action: 'TRACK_UPDATE', from: '2026-12-01', to: expect.any(String) });
  });

  it('"Từ ngày" sau "Đến ngày" → báo lỗi, không gọi API', async () => {
    const list = vi.spyOn(adminApi, 'auditLogs').mockResolvedValue({ items: [], nextCursor: null });
    render(<AuditLogView token="tok" />);
    await screen.findByText('Chưa có thao tác nào trong khoảng này.');
    await userEvent.selectOptions(screen.getByLabelText('Khoảng ngày'), 'Tùy chọn');
    const calls = list.mock.calls.length;
    const from = screen.getByLabelText('Từ ngày');
    await userEvent.clear(from);
    await userEvent.type(from, '2999-01-01');
    expect(await screen.findByText('"Từ ngày" phải trước hoặc bằng "Đến ngày".')).toBeInTheDocument();
    expect(list.mock.calls.length).toBe(calls);
  });

  it('"Xem thêm" lấy trang sau bằng con trỏ và nối vào danh sách', async () => {
    const list = vi
      .spyOn(adminApi, 'auditLogs')
      .mockResolvedValueOnce({ items: [entry()], nextCursor: 'e1' })
      .mockResolvedValueOnce({ items: [entry({ id: 'e9', action: 'TRACK_UPDATE', targetType: 'TRACK' })], nextCursor: null });
    render(<AuditLogView token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Xem thêm' }));
    expect(list.mock.calls[1][1]).toEqual(expect.objectContaining({ cursor: 'e1' }));
    const table = await screen.findByRole('table', { name: 'Nhật ký thao tác' });
    expect(await within(table).findByText('Sửa vị trí')).toBeInTheDocument();
    expect(within(table).getByText('Cấp Pro')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).not.toBeInTheDocument();
  });

  it('lọc theo người; khoảng ngày nhanh; ô ngày chỉ hiện khi Tùy chọn', async () => {
    const list = vi.spyOn(adminApi, 'auditLogs').mockResolvedValue({ items: [], nextCursor: null });
    render(<AuditLogView token="tok" />);
    await userEvent.selectOptions(await screen.findByLabelText('Người thực hiện'), await screen.findByRole('option', { name: 'Lê Hoàng Phúc' }));
    expect(list.mock.calls.at(-1)?.[1]).toMatchObject({ actorId: 'a2' });
    expect(screen.queryByLabelText('Từ ngày')).not.toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Khoảng ngày'), '7 ngày qua');
    const q = list.mock.calls.at(-1)?.[1];
    expect((Date.parse(q!.to!) - Date.parse(q!.from!)) / 86_400_000).toBe(6);
    expect(q).toMatchObject({ actorId: 'a2' });
    await userEvent.selectOptions(screen.getByLabelText('Khoảng ngày'), 'Tùy chọn');
    expect(screen.getByLabelText('Từ ngày')).toHaveValue(q!.from);
  });

  it('Xuất CSV theo bộ lọc đang chọn và tải về; lỗi thì báo', async () => {
    vi.spyOn(adminApi, 'auditLogs').mockResolvedValue({ items: [entry()], nextCursor: null });
    const blob = new Blob(['x']);
    const exportCsv = vi.spyOn(adminApi, 'exportAuditLogs').mockResolvedValueOnce(blob).mockRejectedValueOnce(new ApiError(400, ['Tối đa 5.000 dòng.']));
    const save = vi.spyOn(download, 'saveBlob').mockImplementation(() => undefined);
    render(<AuditLogView token="tok" />);
    await userEvent.selectOptions(screen.getByLabelText('Loại thao tác'), 'PRO_GRANT');
    await userEvent.click(screen.getByRole('button', { name: 'Xuất CSV' }));
    expect(exportCsv).toHaveBeenCalledWith('tok', { action: 'PRO_GRANT', from: expect.any(String), to: expect.any(String) });
    expect(save).toHaveBeenCalledWith(blob, expect.stringMatching(/^nhat-ky-\d{4}-\d{2}-\d{2}-den-\d{4}-\d{2}-\d{2}\.csv$/));
    await userEvent.click(screen.getByRole('button', { name: 'Xuất CSV' }));
    expect(await screen.findByText('Tối đa 5.000 dòng.')).toBeInTheDocument();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('không tải được danh sách người thì vẫn xem được nhật ký', async () => {
    vi.spyOn(adminApi, 'auditActors').mockRejectedValue(new ApiError(500, ['Lỗi.']));
    vi.spyOn(adminApi, 'auditLogs').mockResolvedValue({ items: [entry()], nextCursor: null });
    render(<AuditLogView token="tok" />);
    expect(within(await screen.findByRole('table', { name: 'Nhật ký thao tác' })).getByText('Cấp Pro')).toBeInTheDocument();
    expect(screen.getByLabelText('Người thực hiện')).toHaveDisplayValue('Tất cả người dùng');
  });

  it('lỗi tải → báo lỗi và nút Thử lại', async () => {
    const list = vi
      .spyOn(adminApi, 'auditLogs')
      .mockRejectedValueOnce(new ApiError(500, ['Máy chủ lỗi.']))
      .mockResolvedValueOnce({ items: [entry()], nextCursor: null });
    render(<AuditLogView token="tok" />);
    expect(await screen.findByText('Máy chủ lỗi.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(within(await screen.findByRole('table', { name: 'Nhật ký thao tác' })).getByText('Cấp Pro')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });
});
