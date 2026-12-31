import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, ApiError } from '@/lib/api';
import { InterviewersView } from './interviewers-page';

const LAN = { id: 'u1', name: 'Trần Lan', emailMasked: 'la***@devmail.vn' };
beforeEach(() => {
  vi.restoreAllMocks();
});

describe('InterviewersView (/quan-tri/phong-van-vien)', () => {
  it('danh sách trống có lời giải thích; cấp theo email phải xác nhận rồi mới gọi API', async () => {
    vi.spyOn(adminApi, 'interviewers').mockResolvedValue([]);
    const grant = vi.spyOn(adminApi, 'grantInterviewer').mockResolvedValue(LAN);
    const user = userEvent.setup();
    render(<InterviewersView token="tok" />);
    expect(await screen.findByText('Chưa có phỏng vấn viên')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Email tài khoản'), ' lan.moi@devmail.vn ');
    await user.click(screen.getByRole('button', { name: 'Cấp vai trò' }));
    expect(grant).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toHaveTextContent('không luyện tập được');
    await user.click(screen.getByRole('button', { name: 'Xác nhận cấp' }));
    expect(grant).toHaveBeenCalledWith('tok', 'lan.moi@devmail.vn');
    expect(await screen.findByText('la***@devmail.vn')).toBeInTheDocument();
  });

  it('email sai dạng thì báo dưới ô, không mở hộp xác nhận; lỗi của server hiện nguyên câu', async () => {
    vi.spyOn(adminApi, 'interviewers').mockResolvedValue([]);
    vi.spyOn(adminApi, 'grantInterviewer').mockRejectedValue(new ApiError(404, ['Không tìm thấy tài khoản có email này.']));
    const user = userEvent.setup();
    render(<InterviewersView token="tok" />);
    const email = await screen.findByLabelText('Email tài khoản');
    await user.type(email, 'abc');
    await user.click(screen.getByRole('button', { name: 'Cấp vai trò' }));
    expect(screen.getByText('Email không hợp lệ.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.clear(email);
    await user.type(email, 'x@y.vn');
    await user.click(screen.getByRole('button', { name: 'Cấp vai trò' }));
    await user.click(screen.getByRole('button', { name: 'Xác nhận cấp' }));
    expect(await screen.findByText('Không tìm thấy tài khoản có email này.')).toBeInTheDocument();
  });

  it('thu hồi: xác nhận rồi bỏ khỏi danh sách', async () => {
    vi.spyOn(adminApi, 'interviewers').mockResolvedValue([LAN]);
    const revoke = vi.spyOn(adminApi, 'revokeInterviewer').mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<InterviewersView token="tok" />);
    await user.click(await screen.findByRole('button', { name: 'Thu hồi Trần Lan' }));
    expect(revoke).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Xác nhận thu hồi' }));
    expect(revoke).toHaveBeenCalledWith('tok', 'u1');
    await waitFor(() => expect(screen.queryByText('la***@devmail.vn')).not.toBeInTheDocument());
  });
});
