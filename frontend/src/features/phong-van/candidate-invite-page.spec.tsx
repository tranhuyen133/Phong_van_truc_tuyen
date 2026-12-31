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
    expect(screen.queryByRole('button', { name: 'Xác nhận tham gia' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Từ chối' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở link họp' })).toBeInTheDocument();
  });

  it('link hỏng hoặc hết hạn (404): màn 47 khối 2, có nút về trang chủ, không có "Thử lại"', async () => {
    vi.spyOn(candidateInviteApi, 'info').mockRejectedValue(new ApiError(404, ['Lời mời không tồn tại hoặc đã hết hạn.']));
    render(<CandidateInviteView token="x" />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Link này đã hết hạn hoặc không còn dùng được, hãy liên hệ nhà tuyển dụng' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Quay lại trang chủ' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
  });

  it.each([
    ['mất mạng', new TypeError('fetch failed'), 'Không kết nối được máy chủ. Vui lòng thử lại.'],
    ['máy chủ lỗi', new ApiError(500, ['Máy chủ lỗi']), 'Máy chủ lỗi'],
    ['quá nhiều lần', new ApiError(429, ['Bạn thao tác quá nhiều lần.']), 'Bạn thao tác quá nhiều lần.'],
  ])('%s: không nói là link hết hạn, bấm "Thử lại" thì mở được', async (_name, err, message) => {
    const info = vi.spyOn(candidateInviteApi, 'info').mockRejectedValueOnce(err).mockResolvedValue(INVITE);
    render(<CandidateInviteView token="tok" />);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/hết hạn/)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Phỏng vấn Backend' })).toBeInTheDocument();
    expect(info).toHaveBeenCalledTimes(2);
  });

  it('điện thoại (màn 48): khuyên dùng máy tính, sao chép đúng link lời mời; chép lỗi thì báo', async () => {
    const user = await open();
    expect(screen.getByText('Nên dùng máy tính để làm bài code')).toBeInTheDocument();
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
    await user.click(screen.getByRole('button', { name: 'Sao chép link để mở trên máy tính' }));
    expect(write).toHaveBeenCalledWith(`${window.location.origin}/loi-moi/tok`);
    expect(await screen.findByText(/Đã chép link/)).toBeInTheDocument();
    write.mockRejectedValue(new Error('chặn'));
    await user.click(screen.getByRole('button', { name: 'Sao chép link để mở trên máy tính' }));
    expect(await screen.findByText(/Không chép được link/)).toBeInTheDocument();
    expect(screen.queryByText(/Đã chép link/)).toBeNull();
  });

  it('trả lời lỗi thì báo và giữ nguyên trạng thái', async () => {
    vi.spyOn(candidateInviteApi, 'respond').mockRejectedValue(new ApiError(429, ['Bạn thao tác quá nhiều lần.']));
    const user = await open();
    await user.click(screen.getByRole('button', { name: 'Từ chối' }));
    expect(await screen.findByText('Bạn thao tác quá nhiều lần.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận tham gia' })).toBeEnabled();
  });
});
