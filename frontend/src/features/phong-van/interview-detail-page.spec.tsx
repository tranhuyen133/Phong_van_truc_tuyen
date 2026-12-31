import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, interviewerApi, type InterviewDetail } from '@/lib/api';
import { InterviewDetailView } from './interview-detail-page';

const DETAIL: InterviewDetail = {
  id: 'b1',
  title: 'Phỏng vấn Backend',
  position: 'Backend Developer',
  startsAt: '2027-01-05T07:00:00.000Z',
  durationMin: 60,
  status: 'SCHEDULED',
  meetingUrl: 'https://meet.vd.vn/abc',
  note: 'Hỏi kỹ về SQL',
  scorecardName: 'Backend chuẩn',
  criteria: [{ name: 'Giải quyết vấn đề', required: true, levels: ['Một', 'Hai', 'Ba', 'Bốn'] }],
  candidate: { id: 'c1', name: 'Nguyễn Lan', email: 'lan@vd.vn', position: 'Backend Developer', yearsExperience: 4, skills: ['Go'] },
  participants: [
    { id: 'u1', name: 'Trần Minh', role: 'HOST' },
    { id: 'u2', name: 'Phạm Thu Hà', role: 'INTERVIEWER' },
    { id: 'u3', name: 'Lê Thảo Vy', role: 'OBSERVER' },
  ],
  questions: [{ id: 'q1', title: 'Tổng hai số', difficulty: 'EASY', tags: ['Mảng'] }],
  invite: { state: 'PENDING', sentAt: '2026-12-30T03:00:00.000Z', respondedAt: null },
  others: [{ id: 'b0', title: 'Vòng 1', startsAt: '2026-12-01T07:00:00.000Z', status: 'ENDED' }],
};
const open = async (over: Partial<InterviewDetail> = {}) => {
  vi.spyOn(interviewerApi, 'interview').mockResolvedValue({ ...DETAIL, ...over });
  render(<InterviewDetailView token="tok" id="b1" />);
  await screen.findByRole('heading', { level: 1, name: 'Phỏng vấn Backend' });
  return userEvent.setup();
};

beforeEach(() => vi.restoreAllMocks());

describe('InterviewDetailView (/phong-van/buoi/[id])', () => {
  it('tổng quan: giờ Việt Nam, trạng thái, ứng viên, người tham gia theo vai, đề, buổi khác', async () => {
    await open();
    expect(screen.getByText('Đã lên lịch')).toBeInTheDocument();
    expect(screen.getByText('Thứ Ba, 05/01/2027 · 14:00–15:00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vào phòng' })).toHaveAttribute('href', 'https://meet.vd.vn/abc');
    expect(screen.getByRole('link', { name: 'Vào phòng' })).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
    expect(screen.getByText('lan@vd.vn')).toBeInTheDocument();
    const people = within(screen.getByRole('list', { name: 'Người tham gia' })).getAllByRole('listitem');
    expect(people.map((p) => p.textContent)).toEqual([expect.stringContaining('Chủ trì'), expect.stringContaining('Phỏng vấn viên'), expect.stringContaining('Quan sát viên')]);
    expect(screen.getByText('Tổng hai số')).toBeInTheDocument();
    expect(screen.getByText('Hỏi kỹ về SQL')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vòng 1' })).toHaveAttribute('href', '/phong-van/buoi/b0');
  });

  it('tab dùng được bằng phím mũi tên; tab Phiếu chấm hiện bộ tiêu chí đã chép', async () => {
    const user = await open();
    await user.click(screen.getByRole('tab', { name: 'Tổng quan' }));
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Phiếu chấm' })).toHaveAttribute('aria-selected', 'true');
    const panel = within(screen.getByRole('tabpanel'));
    expect(panel.getByText('Giải quyết vấn đề')).toBeInTheDocument();
    expect(panel.getByText('Bốn')).toBeInTheDocument();
  });

  it('lời mời: đang chờ, gửi lại rồi tải lại trạng thái', async () => {
    const resend = vi.spyOn(interviewerApi, 'resendInterviewInvite').mockResolvedValue({ emailSent: true });
    const user = await open();
    await user.click(screen.getByRole('tab', { name: 'Lời mời' }));
    expect(screen.getByText('Chờ xác nhận')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gửi lại lời mời' }));
    expect(resend).toHaveBeenCalledWith('tok', 'b1');
    expect(await screen.findByText(/Đã gửi lại/)).toBeInTheDocument();
    expect(interviewerApi.interview).toHaveBeenCalledTimes(2);
  });

  it('email chưa gửi được: cảnh báo ngay ở đầu trang', async () => {
    await open({ invite: { state: 'PENDING', sentAt: null, respondedAt: null } });
    expect(screen.getByText(/Chưa gửi được email mời/)).toBeInTheDocument();
  });

  it('gửi lại vẫn lỗi thì báo lỗi', async () => {
    vi.spyOn(interviewerApi, 'resendInterviewInvite').mockResolvedValue({ emailSent: false });
    const user = await open();
    await user.click(screen.getByRole('tab', { name: 'Lời mời' }));
    await user.click(screen.getByRole('button', { name: 'Gửi lại lời mời' }));
    expect(await screen.findByText(/Vẫn chưa gửi được/)).toBeInTheDocument();
  });

  it('đã kết thúc: không còn nút Vào phòng và Gửi lại', async () => {
    const user = await open({ status: 'ENDED', invite: { state: 'ACCEPTED', sentAt: '2026-12-30T03:00:00.000Z', respondedAt: '2026-12-30T04:00:00.000Z' } });
    expect(screen.queryByRole('link', { name: 'Vào phòng' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Lời mời' }));
    expect(screen.getByText('Đã xác nhận')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gửi lại lời mời' })).not.toBeInTheDocument();
  });

  it('không có buổi: hiện câu lỗi và đường về', async () => {
    vi.spyOn(interviewerApi, 'interview').mockRejectedValue(new ApiError(404, ['Không tìm thấy buổi phỏng vấn.']));
    render(<InterviewDetailView token="tok" id="x" />);
    expect(await screen.findByText('Không tìm thấy buổi phỏng vấn.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ứng viên/ })).toHaveAttribute('href', '/phong-van/ung-vien');
  });
});
