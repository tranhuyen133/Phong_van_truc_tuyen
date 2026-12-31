import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, candidateInviteApi, type CandidateInvite } from '@/lib/api';
import { CandidateInviteView } from './candidate-invite-page';

const INVITE: CandidateInvite = {
  workspaceName: 'Công ty Demo',
  hasLogo: false,
  retentionDays: 90,
  candidateName: 'Nguyễn Lan',
  title: 'Phỏng vấn Backend',
  startsAt: '2027-01-05T07:00:00.000Z',
  durationMin: 60,
  meetingUrl: 'https://meet.vd.vn/abc',
  interviewers: ['Trần Minh', 'Phạm Thu Hà'],
  state: 'PENDING',
  canRespond: true,
};
const open = async (over: Partial<CandidateInvite> = {}) => {
  vi.spyOn(candidateInviteApi, 'info').mockResolvedValue({ ...INVITE, ...over });
  render(<CandidateInviteView token="tok" />);
  await screen.findByRole('heading', { level: 1 });
  return userEvent.setup();
};

beforeEach(() => vi.restoreAllMocks());

describe('CandidateInviteView (/loi-moi/[token])', () => {
  it('giờ hẹn, thời lượng, người phỏng vấn, link họp, thêm vào lịch', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1, name: 'Phỏng vấn Backend' })).toBeInTheDocument();
    expect(screen.getByText('Thứ Ba, 05/01/2027 · 14:00–15:00')).toBeInTheDocument();
    expect(screen.getByText('Trần Minh, Phạm Thu Hà')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở link họp' })).toHaveAttribute('href', 'https://meet.vd.vn/abc');
    expect(screen.getByRole('link', { name: 'Thêm vào lịch' })).toHaveAttribute('href', '/api/invites/tok/calendar');
  });

  it('thông báo xử lý dữ liệu: ai lưu, để làm gì, bao lâu, xóa thế nào', async () => {
    await open();
    const box = screen.getByRole('region', { name: 'Dữ liệu của bạn' });
    expect(box).toHaveTextContent('Công ty Demo lưu họ tên, email');
    expect(box).toHaveTextContent('để tổ chức và đánh giá buổi phỏng vấn');
    expect(box).toHaveTextContent('90 ngày');
    expect(box).toHaveTextContent('trả lời email mời');
    expect(screen.getByRole('link', { name: 'Chính sách dữ liệu' })).toHaveAttribute('href', '/chinh-sach-du-lieu');
  });

  it('xác nhận, rồi đổi sang từ chối được', async () => {
    const respond = vi.spyOn(candidateInviteApi, 'respond').mockImplementation(async (_t, state) => ({ state }));
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Xác nhận tham gia' }));
    expect(respond).toHaveBeenCalledWith('tok', 'ACCEPTED');
    expect(await screen.findByText(/Bạn đã xác nhận tham gia/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xác nhận tham gia' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(await screen.findByText(/Bạn đã từ chối/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận tham gia' })).toBeInTheDocument();
  });

  it('buổi đã bắt đầu: không còn nút trả lời, vẫn mở được link họp', async () => {
    await open({ canRespond: false, state: 'ACCEPTED' });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở link họp' })).toBeInTheDocument();
  });

  it('link hỏng hoặc hết hạn', async () => {
    vi.spyOn(candidateInviteApi, 'info').mockRejectedValue(new ApiError(404, ['Lời mời không tồn tại hoặc đã hết hạn.']));
    render(<CandidateInviteView token="x" />);
    expect(await screen.findByText('Lời mời không tồn tại hoặc đã hết hạn.')).toBeInTheDocument();
  });

  it('trả lời lỗi thì báo và giữ nguyên trạng thái', async () => {
    vi.spyOn(candidateInviteApi, 'respond').mockRejectedValue(new ApiError(429, ['Bạn thao tác quá nhiều lần.']));
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(await screen.findByText('Bạn thao tác quá nhiều lần.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận tham gia' })).toBeEnabled();
  });
});
