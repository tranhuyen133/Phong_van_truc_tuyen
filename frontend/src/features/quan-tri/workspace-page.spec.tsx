import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, type Workspace } from '@/lib/api';
import { WorkspaceView } from './workspace-page';

const WS: Workspace = { name: 'Công ty Demo', emailDomain: null, language: 'vi', retentionDays: 180, logoUpdatedAt: null };

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(adminApi, 'workspace').mockResolvedValue(WS);
});

describe('WorkspaceView (/quan-tri/cai-dat)', () => {
  it('menu con đủ 6 mục; lịch và ATS chỉ "Sắp có", không có nút kết nối; nêu quyền xóa của ứng viên', async () => {
    render(<WorkspaceView token="tok" />);
    await screen.findByLabelText('Tên tổ chức');
    const menu = screen.getByRole('navigation', { name: 'Mục cài đặt' });
    for (const [name, href] of [
      ['Tổ chức', '/quan-tri/cai-dat'],
      ['Thành viên', '/quan-tri/cai-dat/thanh-vien'],
      ['Mẫu phiếu chấm', '/quan-tri/cai-dat/mau-scorecard'],
      ['Lưu trữ dữ liệu', '/quan-tri/cai-dat#luu-tru'],
      ['Tích hợp', '/quan-tri/cai-dat#tich-hop'],
      ['Nhật ký thao tác', '/quan-tri/nhat-ky'],
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(name) })).toHaveAttribute('href', href);
    }
    expect(menu).toBeInTheDocument();
    expect(screen.getAllByText('Sắp có')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Kết nối/ })).not.toBeInTheDocument();
    expect(screen.getByText(/luôn có quyền yêu cầu xóa/)).toBeInTheDocument();
  });

  it('sửa rồi lưu: chỉ gửi phần đã đổi; chưa đổi thì nút Lưu khóa', async () => {
    const save = vi.spyOn(adminApi, 'updateWorkspace').mockResolvedValue({ ...WS, name: 'Công ty Mới', emailDomain: 'moi.vn' });
    const user = userEvent.setup();
    render(<WorkspaceView token="tok" />);
    const name = await screen.findByLabelText('Tên tổ chức');
    const button = screen.getByRole('button', { name: 'Lưu thay đổi' });
    expect(button).toBeDisabled();
    await user.clear(name);
    await user.type(name, 'Công ty Mới');
    await user.type(screen.getByLabelText('Tên miền email công ty'), '@moi.vn');
    await user.click(button);
    expect(save).toHaveBeenCalledWith('tok', { name: 'Công ty Mới', emailDomain: '@moi.vn' });
    expect(await screen.findByText('Đã lưu thay đổi.')).toBeInTheDocument();
    expect(button).toBeDisabled();
  });

  it('giảm số ngày lưu phải xác nhận; tăng thì không', async () => {
    const save = vi.spyOn(adminApi, 'updateWorkspace').mockImplementation(async (_t, p) => ({ ...WS, ...p }) as Workspace);
    const user = userEvent.setup();
    render(<WorkspaceView token="tok" />);
    await user.click(await screen.findByRole('radio', { name: '30 ngày' }));
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toHaveTextContent('không lấy lại được');
    await user.click(screen.getByRole('button', { name: 'Xác nhận giảm' }));
    expect(save).toHaveBeenCalledWith('tok', { retentionDays: 30 });
    await screen.findByText('Đã lưu thay đổi.');
    await user.click(screen.getByRole('radio', { name: '90 ngày' }));
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(save).toHaveBeenLastCalledWith('tok', { retentionDays: 90 });
  });

  it('logo: file không phải PNG hoặc quá 2 MB thì báo ngay, không gọi API; PNG thì tải lên và hiện ảnh', async () => {
    const up = vi.spyOn(adminApi, 'uploadLogo').mockResolvedValue({ ...WS, logoUpdatedAt: '2026-12-29T03:00:00.000Z' });
    render(<WorkspaceView token="tok" />);
    const input = await screen.findByLabelText('Chọn logo PNG');
    const pick = (file: File) => fireEvent.change(input, { target: { files: [file] } });
    pick(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }));
    expect(screen.getByText('Logo phải là ảnh PNG, tối đa 2 MB.')).toBeInTheDocument();
    pick(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'to.png', { type: 'image/png' }));
    expect(up).not.toHaveBeenCalled();
    const ok = new File([new Uint8Array(10)], 'ok.png', { type: 'image/png' });
    pick(ok);
    expect(up).toHaveBeenCalledWith('tok', ok);
    expect(await screen.findByRole('img', { name: 'Logo tổ chức' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xóa logo' })).toBeInTheDocument();
  });
});
