import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, interviewerApi, type CandidatePage, type InterviewListItem } from '@/lib/api';
import { ScheduleView } from './schedule-page';

const at = (time: string, day = '2027-01-05') => new Date(`${day}T${time}:00+07:00`);
const item = (id: string, name: string, time: string, over: Partial<InterviewListItem> = {}): InterviewListItem => ({
  id,
  title: `Vòng ${id}`,
  position: 'Backend Developer',
  startsAt: at(time).toISOString(),
  durationMin: 60,
  status: 'SCHEDULED',
  candidateName: name,
  meetingUrl: `https://meet.vd.vn/${id}`,
  questionCount: 3,
  inviteState: 'PENDING',
  participants: [],
  ...over,
});
const candidates = (total: number): CandidatePage => ({ items: [], total, positions: [] });
const mockList = (items: InterviewListItem[]) => vi.spyOn(interviewerApi, 'interviews').mockResolvedValue(items);
const show = () => render(<ScheduleView token="tok" userId="u1" />);
const cards = async () => within(await screen.findByRole('list', { name: 'Buổi phỏng vấn hôm nay' })).getAllByRole('listitem');

beforeEach(() => {
  vi.restoreAllMocks();
  vi.useFakeTimers({ toFake: ['Date'], now: at('10:15') });
});
afterEach(() => vi.useRealTimers());

describe('ScheduleView (/phong-van/lich, màn 49)', () => {
  it('chỉ hỏi buổi của mình trong ngày Việt Nam; hiện ngày, số buổi, giờ, ứng viên, tên buổi, số câu hỏi', async () => {
    const list = mockList([item('a', 'Nguyễn Lan', '10:00'), item('b', 'Trần Minh', '14:00', { questionCount: 0 })]);
    show();
    const [first, second] = await cards();
    expect(list).toHaveBeenCalledExactlyOnceWith('tok', { from: '2027-01-05', to: '2027-01-05', userId: 'u1' });
    expect(screen.getByRole('heading', { level: 1, name: 'Lịch hôm nay' })).toBeInTheDocument();
    expect(screen.getByText('Thứ Ba, 05/01/2027')).toBeInTheDocument();
    expect(screen.getByText('2 buổi')).toBeInTheDocument();
    expect(first).toHaveTextContent('10:00–11:00');
    expect(first).toHaveTextContent('Đang diễn ra');
    expect(first).toHaveTextContent('Backend Developer');
    expect(first).toHaveTextContent('Vòng a · 3 câu hỏi');
    expect(second).toHaveTextContent('Sắp tới');
    expect(second).toHaveTextContent('Vòng b · Không dùng đề');
  });

  it('đang diễn ra: "Vào phòng" mở link họp ở tab mới; chưa tới giờ: "Chi tiết". Tên ứng viên luôn dẫn tới chi tiết', async () => {
    mockList([item('a', 'Nguyễn Lan', '10:00'), item('b', 'Trần Minh', '14:00')]);
    show();
    const [first, second] = await cards();
    const enter = within(first).getByRole('link', { name: 'Vào phòng, buổi với Nguyễn Lan' });
    expect(enter).toHaveAttribute('href', 'https://meet.vd.vn/a');
    expect(enter).toHaveAttribute('target', '_blank');
    expect(enter).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(first).getByRole('link', { name: 'Nguyễn Lan' })).toHaveAttribute('href', '/phong-van/buoi/a');
    expect(within(second).queryByText('Vào phòng')).not.toBeInTheDocument();
    expect(within(second).getByRole('link', { name: 'Chi tiết buổi với Trần Minh' })).toHaveAttribute('href', '/phong-van/buoi/b');
  });

  it('để trang mở: tới phút thứ 10 trước giờ thì nút tự đổi; qua nửa đêm thì tải ngày mới', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'], now: at('13:49') });
    const list = mockList([item('b', 'Trần Minh', '14:00')]);
    show();
    await act(async () => {});
    expect(screen.queryByText('Vào phòng')).not.toBeInTheDocument();
    await act(async () => void vi.advanceTimersByTime(60_000));
    expect(screen.getByText('Vào phòng')).toBeInTheDocument();
    vi.setSystemTime(at('00:00', '2027-01-06'));
    await act(async () => void vi.advanceTimersByTime(30_000));
    expect(list).toHaveBeenLastCalledWith('tok', { from: '2027-01-06', to: '2027-01-06', userId: 'u1' });
  });

  it('ngày trống nhưng đã có ứng viên: "Hôm nay bạn không có buổi nào" và nút tạo buổi', async () => {
    mockList([]);
    vi.spyOn(interviewerApi, 'candidates').mockResolvedValue(candidates(4));
    show();
    expect(await screen.findByText('Hôm nay bạn không có buổi nào')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tạo buổi phỏng vấn' })).toHaveAttribute('href', '/phong-van/buoi/moi');
    expect(screen.queryByText('0 buổi')).not.toBeInTheDocument();
  });

  it('chưa có ứng viên nào: câu chữ cho lần đầu; hỏi số ứng viên lỗi thì dùng câu ngày trống', async () => {
    mockList([]);
    const ask = vi.spyOn(interviewerApi, 'candidates').mockResolvedValue(candidates(0));
    const { unmount } = show();
    expect(await screen.findByText('Chưa có buổi phỏng vấn nào. Tạo buổi đầu tiên nhé')).toBeInTheDocument();
    unmount();
    ask.mockRejectedValue(new ApiError(500, ['Lỗi']));
    show();
    expect(await screen.findByText('Hôm nay bạn không có buổi nào')).toBeInTheDocument();
  });

  it('tải lỗi: báo lỗi và "Thử lại"', async () => {
    const list = vi.spyOn(interviewerApi, 'interviews').mockRejectedValueOnce(new ApiError(500, ['Máy chủ lỗi'])).mockResolvedValue([item('a', 'Nguyễn Lan', '10:00')]);
    show();
    expect(await screen.findByText('Máy chủ lỗi')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await cards()).toHaveLength(1);
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('Máy chủ lỗi')).not.toBeInTheDocument();
  });
});
