import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, ApiError, type MemberList } from '@/lib/api';
import { MembersView } from './members-page';

const LIST: MemberList = {
  members: [
    { id: 'a1', name: 'Trần Minh', emailMasked: 'mi***@demo.vn', role: 'ADMIN', joinedAt: '2026-03-12T03:00:00.000Z' },
    { id: 'u1', name: 'Phạm Thu Hà', emailMasked: 'ha***@demo.vn', role: 'INTERVIEWER', joinedAt: null },
  ],
  invites: [
    { id: 'i1', emailMasked: 'qu***@demo.vn', expiresAt: '2027-01-05T03:00:00.000Z', expired: false, sent: true },
    { id: 'i2', emailMasked: 'lo***@demo.vn', expiresAt: '2027-01-05T03:00:00.000Z', expired: false, sent: false },
    { id: 'i3', emailMasked: 'cu***@demo.vn', expiresAt: '2026-12-01T03:00:00.000Z', expired: true, sent: true },
  ],
};
const rowOf = (text: string) => screen.getByText(text).closest('tr')!;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(adminApi, 'members').mockResolvedValue(LIST);
});

describe('MembersView (/quan-tri/cai-dat/thanh-vien)', () => {
  it('bảng: vai trò, trạng thái, ngày tham gia; quản trị viên không có nút thu hồi', async () => {
    render(<MembersView token="tok" />);
    await screen.findByText('Trần Minh');
    expect(within(rowOf('Trần Minh')).getByText('Quản trị')).toBeInTheDocument();
    expect(within(rowOf('Trần Minh')).getByText('12/03/2026')).toBeInTheDocument();
    expect(within(rowOf('Trần Minh')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(rowOf('Phạm Thu Hà')).getByText('Đã tham gia')).toBeInTheDocument();
    expect(within(rowOf('qu***@demo.vn')).getByText('Đang chờ')).toBeInTheDocument();
    expect(within(rowOf('lo***@demo.vn')).getByText('Chưa gửi được')).toBeInTheDocument();
    expect(within(rowOf('cu***@demo.vn')).getByText('Hết hạn')).toBeInTheDocument();
    expect(screen.getByText('2 đã tham gia, 3 lời mời đang chờ')).toBeInTheDocument();
  });

  it('mời nhiều email: tách theo dấu phẩy và Enter, bỏ trùng, xóa được từng thẻ, báo kết quả từng email', async () => {
    const invite = vi.spyOn(adminApi, 'inviteMembers').mockResolvedValue({
      results: [
        { email: 'a@demo.vn', status: 'INVITED' },
        { email: 'b@demo.vn', status: 'WRONG_DOMAIN' },
      ],
    });
    const user = userEvent.setup();
    render(<MembersView token="tok" />);
    const input = await screen.findByLabelText('Địa chỉ email');
    await user.type(input, 'A@demo.vn, b@demo.vn,a@demo.vn,{Enter}c@demo.vn{Enter}');
    await user.click(screen.getByRole('button', { name: 'Bỏ c@demo.vn' }));
    await user.click(screen.getByRole('button', { name: 'Gửi lời mời' }));
    expect(invite).toHaveBeenCalledWith('tok', ['a@demo.vn', 'b@demo.vn']);
    const results = await screen.findByRole('list', { name: 'Kết quả mời' });
    expect(results).toHaveTextContent('a@demo.vn: đã gửi lời mời');
    expect(results).toHaveTextContent('b@demo.vn: sai tên miền');
    expect(adminApi.members).toHaveBeenCalledTimes(2);
  });

  it('email gõ dở vẫn được tính khi bấm gửi; email sai thì báo, không gọi API', async () => {
    const invite = vi.spyOn(adminApi, 'inviteMembers').mockResolvedValue({ results: [] });
    const user = userEvent.setup();
    render(<MembersView token="tok" />);
    const input = await screen.findByLabelText('Địa chỉ email');
    await user.type(input, 'abc');
    await user.click(screen.getByRole('button', { name: 'Gửi lời mời' }));
    expect(screen.getByText('Email không hợp lệ: abc')).toBeInTheDocument();
    expect(invite).not.toHaveBeenCalled();
    await user.clear(input);
    await user.type(input, 'd@demo.vn');
    await user.click(screen.getByRole('button', { name: 'Gửi lời mời' }));
    expect(invite).toHaveBeenCalledWith('tok', ['d@demo.vn']);
  });

  it('gửi lại, hủy lời mời; lỗi của server hiện nguyên câu', async () => {
    const resend = vi.spyOn(adminApi, 'resendInvite').mockRejectedValue(new ApiError(429, ['Đã gửi quá 30 email mời trong một giờ.']));
    const cancel = vi.spyOn(adminApi, 'cancelInvite').mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MembersView token="tok" />);
    await user.click(await screen.findByRole('button', { name: 'Gửi lại cho qu***@demo.vn' }));
    expect(resend).toHaveBeenCalledWith('tok', 'i1');
    expect(await screen.findByText('Đã gửi quá 30 email mời trong một giờ.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hủy lời mời qu***@demo.vn' }));
    expect(cancel).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Xác nhận hủy' }));
    expect(cancel).toHaveBeenCalledWith('tok', 'i1');
  });

  it('thu hồi: xác nhận rồi mới gọi API và tải lại danh sách', async () => {
    const revoke = vi.spyOn(adminApi, 'revokeInterviewer').mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MembersView token="tok" />);
    await user.click(await screen.findByRole('button', { name: 'Thu hồi Phạm Thu Hà' }));
    expect(revoke).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Xác nhận thu hồi' }));
    expect(revoke).toHaveBeenCalledWith('tok', 'u1');
    await waitFor(() => expect(adminApi.members).toHaveBeenCalledTimes(2));
  });
});
