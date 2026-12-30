import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, interviewerApi, practiceApi, type InterviewerQuestionSummary, type Track } from '@/lib/api';
import { InterviewNewView } from './interview-new-page';

const question = (id: string, title: string, tags: string[]) => ({ id, title, tags, difficulty: 'EASY', type: 'SQL', active: false }) as InterviewerQuestionSummary;
const created = vi.fn();

beforeEach(() => {
  vi.restoreAllMocks();
  created.mockReset();
  vi.spyOn(practiceApi, 'tracks').mockResolvedValue([{ id: 't', nameVi: 'Lập trình viên Backend' } as Track]);
  vi.spyOn(interviewerApi, 'questions').mockResolvedValue([question('q1', 'Tổng hai số', ['Mảng']), question('q2', 'Top 3 sản phẩm', ['SQL']), question('q3', 'Đường đi ngắn nhất', ['Đồ thị'])]);
  vi.spyOn(interviewerApi, 'colleagues').mockResolvedValue([
    { id: 'u2', name: 'Phạm Thu Hà' },
    { id: 'u3', name: 'Lê Thảo Vy' },
  ]);
  vi.spyOn(interviewerApi, 'scorecardTemplates').mockResolvedValue([
    { id: 'm2', name: 'Frontend', isDefault: false, criteriaCount: 3 },
    { id: 'm1', name: 'Backend chuẩn', isDefault: true, criteriaCount: 4 },
  ]);
  vi.spyOn(interviewerApi, 'candidates').mockResolvedValue({ items: [], total: 0, positions: [] });
});

async function open() {
  const user = userEvent.setup();
  render(<InterviewNewView token="tok" onCreated={created} />);
  await screen.findByText('Tổng hai số');
  return user;
}
async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Tiêu đề'), 'Vòng kỹ thuật');
  await user.type(screen.getByLabelText('Vị trí ứng tuyển'), 'Backend');
  await user.type(screen.getByLabelText('Ngày'), '2027-01-05');
  await user.type(screen.getByLabelText('Giờ bắt đầu'), '14:00');
  await user.type(screen.getByLabelText('Link họp'), 'https://meet.vd.vn/abc');
  await user.type(screen.getByLabelText('Họ tên ứng viên'), 'Nguyễn Lan');
  await user.type(screen.getByLabelText('Email ứng viên'), 'lan@vd.vn');
}
const save = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Lưu và gửi lời mời' }));

describe('InterviewNewView (/phong-van/buoi/moi)', () => {
  it('đủ thông tin thì gửi đúng dữ liệu, giờ kèm múi giờ Việt Nam, đề theo thứ tự đã sắp', async () => {
    const create = vi.spyOn(interviewerApi, 'createInterview').mockResolvedValue({ id: 'b1', emailSent: true });
    const user = await open();
    await fill(user);
    await user.click(screen.getByRole('radio', { name: '90 phút' }));
    await user.click(within(screen.getByRole('group', { name: 'Người phỏng vấn cùng' })).getByRole('checkbox', { name: 'Phạm Thu Hà' }));
    await user.click(within(screen.getByRole('group', { name: 'Quan sát viên' })).getByRole('checkbox', { name: 'Lê Thảo Vy' }));
    await user.click(screen.getByRole('button', { name: 'Thêm Tổng hai số' }));
    await user.click(screen.getByRole('button', { name: 'Thêm Top 3 sản phẩm' }));
    await user.click(screen.getByRole('button', { name: 'Đưa Top 3 sản phẩm lên' }));
    await save(user);
    expect(create).toHaveBeenCalledWith('tok', {
      title: 'Vòng kỹ thuật',
      position: 'Backend',
      startsAt: '2027-01-05T14:00:00+07:00',
      durationMin: 90,
      meetingUrl: 'https://meet.vd.vn/abc',
      note: '',
      scorecardTemplateId: 'm1',
      candidate: { name: 'Nguyễn Lan', email: 'lan@vd.vn' },
      interviewerIds: ['u2'],
      observerIds: ['u3'],
      questionIds: ['q2', 'q1'],
    });
    await waitFor(() => expect(created).toHaveBeenCalledWith('b1'));
  });

  it('thiếu trường hoặc link không https: báo ở từng ô, không gọi API', async () => {
    const create = vi.spyOn(interviewerApi, 'createInterview');
    const user = await open();
    await user.type(screen.getByLabelText('Link họp'), 'http://a.vn');
    await save(user);
    for (const text of ['Nhập tiêu đề buổi', 'Nhập vị trí ứng tuyển', 'Chọn ngày', 'Chọn giờ', 'Link họp phải bắt đầu bằng https://', 'Vui lòng nhập họ tên', 'Vui lòng nhập email']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(create).not.toHaveBeenCalled();
  });

  it('trùng lịch: câu lỗi hiện cạnh ô giờ, dữ liệu đã nhập còn nguyên', async () => {
    vi.spyOn(interviewerApi, 'createInterview').mockRejectedValue(new ApiError(409, ['Giờ này bị trùng lịch của Phạm Thu Hà.'], 'SCHEDULE_CONFLICT'));
    const user = await open();
    await fill(user);
    await save(user);
    expect(await screen.findByText('Giờ này bị trùng lịch của Phạm Thu Hà.')).toBeInTheDocument();
    expect(screen.getByLabelText('Giờ bắt đầu')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Tiêu đề')).toHaveValue('Vòng kỹ thuật');
    expect(created).not.toHaveBeenCalled();
  });

  it('gợi ý ứng viên đã có; chọn thì điền sẵn và báo dùng hồ sơ cũ', async () => {
    vi.mocked(interviewerApi.candidates).mockResolvedValue({
      items: [{ id: 'c1', name: 'Nguyễn Lan', email: 'lan@vd.vn', position: 'Backend', yearsExperience: null, skills: [], note: null, interviewCount: 1, lastInterview: null }],
      total: 1,
      positions: [],
    });
    const user = await open();
    await user.type(screen.getByLabelText('Họ tên ứng viên'), 'nguyen');
    await user.click(await screen.findByRole('button', { name: /Nguyễn Lan.*lan@vd.vn/ }));
    expect(screen.getByLabelText('Họ tên ứng viên')).toHaveValue('Nguyễn Lan');
    expect(screen.getByLabelText('Email ứng viên')).toHaveValue('lan@vd.vn');
    expect(await screen.findByText(/Đã có hồ sơ Nguyễn Lan/)).toBeInTheDocument();
  });

  it('một người không vừa phỏng vấn vừa quan sát; đề tìm không dấu, bỏ chọn được', async () => {
    const user = await open();
    await user.click(within(screen.getByRole('group', { name: 'Người phỏng vấn cùng' })).getByRole('checkbox', { name: 'Phạm Thu Hà' }));
    expect(within(screen.getByRole('group', { name: 'Quan sát viên' })).getByRole('checkbox', { name: 'Phạm Thu Hà' })).toBeDisabled();
    await user.type(screen.getByLabelText('Tìm đề theo tên hoặc chủ đề'), 'duong di');
    expect(screen.queryByText('Tổng hai số')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Thêm Đường đi ngắn nhất' }));
    expect(screen.getByText('1 đề đã chọn')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bỏ Đường đi ngắn nhất' }));
    expect(screen.getByText('0 đề đã chọn')).toBeInTheDocument();
  });

  it('báo trước: ứng viên thấy email của người tạo', async () => {
    await open();
    expect(screen.getByText(/thấy email của bạn/)).toBeInTheDocument();
  });
});
