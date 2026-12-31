import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, interviewerApi, type Candidate, type CandidatePage } from '@/lib/api';
import { CandidatesView } from './candidates-page';

const LAN: Candidate = {
  id: 'c1',
  name: 'Nguyễn Lan',
  email: 'lan@vd.vn',
  position: 'Backend Developer',
  yearsExperience: 4,
  skills: ['Go', 'SQL'],
  note: 'giới thiệu',
  interviewCount: 2,
  lastInterview: { id: 'b1', startsAt: '2027-01-05T07:00:00.000Z' },
};
const HUY: Candidate = { ...LAN, id: 'c2', name: 'Phạm Huy', email: 'huy@vd.vn', yearsExperience: null, skills: [], note: null, interviewCount: 0, lastInterview: null };
const page = (over: Partial<CandidatePage> = {}): CandidatePage => ({ items: [LAN, HUY], total: 2, positions: ['Backend Developer', 'Frontend'], ...over });
const row = (name: string) => screen.getByText(name).closest('tr')!;

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(interviewerApi, 'candidates').mockResolvedValue(page());
});

describe('CandidatesView (/phong-van/ung-vien)', () => {
  it('bảng: email, vị trí, số buổi, buổi gần nhất dẫn tới trang buổi; chưa có buổi thì "—"', async () => {
    render(<CandidatesView token="tok" />);
    await screen.findByText('Nguyễn Lan');
    expect(screen.getByText('2 ứng viên')).toBeInTheDocument();
    expect(within(row('Nguyễn Lan')).getByText('lan@vd.vn')).toBeInTheDocument();
    expect(within(row('Nguyễn Lan')).getByRole('link', { name: '05/01/2027 14:00' })).toHaveAttribute('href', '/phong-van/buoi/b1');
    expect(within(row('Phạm Huy')).getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Tạo buổi phỏng vấn/ })).toHaveAttribute('href', '/phong-van/buoi/moi');
  });

  it('lọc: gọi lại API với từ khóa, vị trí, ngày; đổi bộ lọc thì về trang 1', async () => {
    vi.mocked(interviewerApi.candidates).mockResolvedValue(page({ total: 45 }));
    const user = userEvent.setup();
    render(<CandidatesView token="tok" />);
    await screen.findByText('Trang 1/3');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));
    await screen.findByText('Trang 2/3');
    expect(interviewerApi.candidates).toHaveBeenLastCalledWith('tok', expect.objectContaining({ page: 2 }));
    await user.type(screen.getByLabelText('Tìm theo tên hoặc email'), 'lan');
    await user.selectOptions(screen.getByLabelText('Vị trí'), 'Frontend');
    await waitFor(() => expect(interviewerApi.candidates).toHaveBeenLastCalledWith('tok', expect.objectContaining({ q: 'lan', position: 'Frontend', page: 1 })));
  });

  it('thêm ứng viên: thiếu trường thì báo, không gọi API; đủ thì gửi, kỹ năng tách theo dấu phẩy', async () => {
    const create = vi.spyOn(interviewerApi, 'createCandidate').mockResolvedValue(HUY);
    const user = userEvent.setup();
    render(<CandidatesView token="tok" />);
    await screen.findByText('Nguyễn Lan');
    await user.click(screen.getByRole('button', { name: 'Thêm ứng viên' }));
    const box = within(screen.getByRole('dialog', { name: 'Thêm ứng viên' }));
    await user.click(box.getByRole('button', { name: 'Lưu' }));
    expect(box.getByText('Vui lòng nhập họ tên')).toBeInTheDocument();
    expect(box.getByText('Vui lòng nhập email')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    await user.type(box.getByLabelText('Họ tên'), 'Phạm Huy');
    await user.type(box.getByLabelText('Email'), 'huy@vd.vn');
    await user.type(box.getByLabelText('Vị trí ứng tuyển'), 'Frontend');
    await user.type(box.getByLabelText('Kỹ năng'), 'React, CSS, ');
    await user.click(box.getByRole('button', { name: 'Lưu' }));
    expect(create).toHaveBeenCalledWith('tok', { name: 'Phạm Huy', email: 'huy@vd.vn', position: 'Frontend', yearsExperience: null, skills: ['React', 'CSS'], note: '' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(interviewerApi.candidates).toHaveBeenCalledTimes(2);
  });

  it('sửa: điền sẵn; email trùng thì báo trong hộp', async () => {
    vi.spyOn(interviewerApi, 'updateCandidate').mockRejectedValue(new ApiError(409, ['Đã có ứng viên dùng email này.']));
    const user = userEvent.setup();
    render(<CandidatesView token="tok" />);
    await user.click(await screen.findByRole('button', { name: 'Sửa Nguyễn Lan' }));
    const box = within(screen.getByRole('dialog', { name: 'Sửa ứng viên' }));
    expect(box.getByLabelText('Kỹ năng')).toHaveValue('Go, SQL');
    expect(box.getByLabelText('Số năm kinh nghiệm')).toHaveValue(4);
    await user.click(box.getByRole('button', { name: 'Lưu' }));
    expect(await box.findByText('Đã có ứng viên dùng email này.')).toBeInTheDocument();
  });

  it('xóa: hỏi lại, nói rõ xóa cả buổi và ứng viên không được báo', async () => {
    const remove = vi.spyOn(interviewerApi, 'deleteCandidate').mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<CandidatesView token="tok" />);
    await user.click(await screen.findByRole('button', { name: 'Xóa Nguyễn Lan' }));
    const box = within(screen.getByRole('dialog'));
    expect(box.getByText(/2 buổi phỏng vấn/)).toBeInTheDocument();
    expect(box.getByText(/không nhận được thông báo/)).toBeInTheDocument();
    expect(remove).not.toHaveBeenCalled();
    await user.click(box.getByRole('button', { name: 'Xóa hẳn' }));
    expect(remove).toHaveBeenCalledWith('tok', 'c1');
  });

  it('chưa có ai, không khớp bộ lọc, lỗi mạng: mỗi trường hợp một câu', async () => {
    vi.mocked(interviewerApi.candidates).mockResolvedValueOnce(page({ items: [], total: 0, positions: [] }));
    const { unmount } = render(<CandidatesView token="tok" />);
    expect(await screen.findByText('Chưa có ứng viên nào')).toBeInTheDocument();
    unmount();
    vi.mocked(interviewerApi.candidates).mockRejectedValueOnce(new ApiError(500, ['Hỏng']));
    render(<CandidatesView token="tok" />);
    expect(await screen.findByText('Hỏng')).toBeInTheDocument();
    vi.mocked(interviewerApi.candidates).mockResolvedValue(page({ items: [], total: 0 }));
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Không có ứng viên nào khớp.')).toBeInTheDocument();
  });
});
