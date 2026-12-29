import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, interviewerApi, practiceApi, type AdminQuestion, type InterviewerQuestionSummary, type Track } from '@/lib/api';
import { InterviewerQuestionEditor, InterviewerQuestionList } from './question-bank-page';

function row(over: Partial<InterviewerQuestionSummary> = {}): InterviewerQuestionSummary {
  return {
    id: 'q1', title: 'Tổng hai số', type: 'ALGORITHM', difficulty: 'EASY', tags: ['cơ bản'], trackSlugs: ['backend'],
    levels: ['intern'], languages: ['python'], publicTests: 3, hiddenTests: 5, sessionCount: 34, active: true,
    verifiedAt: '2026-12-09T03:00:00.000Z', updatedAt: '2026-12-09T03:00:00.000Z', inUse: false, correctRate: 78, ...over,
  };
}

function detail(over: Partial<AdminQuestion> = {}): AdminQuestion {
  return {
    id: 'q1', title: 'Tổng hai số', bodyMd: 'In a + b.', type: 'ALGORITHM', difficulty: 'EASY', tags: ['cơ bản'], solutionMd: null,
    trackSlugs: ['backend'], levels: ['intern'], languages: [{ language: 'python', starterCode: '', referenceCode: 'print(1)' }],
    tests: [{ input: '1 2', expectedOutput: '3', isHidden: false }], active: false, verifiedAt: null,
    updatedAt: '2026-12-16T00:00:00.000Z', inUse: false, ...over,
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(practiceApi, 'tracks').mockResolvedValue([{ id: 't1', slug: 'backend', nameVi: 'Lập trình viên Backend' }] as Track[]);
});

describe('InterviewerQuestionList (/phong-van/cau-hoi, màn 7)', () => {
  it('hiện loại, độ khó, thẻ, số lần dùng, tỷ lệ làm đúng, ngày cập nhật; chưa ai nộp thì "—"', async () => {
    vi.spyOn(interviewerApi, 'questions').mockResolvedValue([row(), row({ id: 'q2', title: 'Đề mới', correctRate: null, sessionCount: 0 })]);
    render(<InterviewerQuestionList token="tok" />);
    const table = await screen.findByRole('table', { name: 'Ngân hàng câu hỏi' });
    const first = within(table).getByText('Tổng hai số').closest('tr')!;
    for (const text of ['Thuật toán', 'Dễ', 'cơ bản', '34', '78%', '09/12/2026']) expect(within(first).getByText(text)).toBeInTheDocument();
    expect(within(first).getByRole('link', { name: 'Xem Tổng hai số' })).toHaveAttribute('href', '/phong-van/cau-hoi/q1');
    expect(within(within(table).getByText('Đề mới').closest('tr')!).getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Thêm câu hỏi/ })).toHaveAttribute('href', '/phong-van/cau-hoi/moi');
  });

  it('tìm theo tiêu đề hoặc thẻ (không phân biệt hoa thường, dấu), lọc độ khó; không khớp thì báo', async () => {
    vi.spyOn(interviewerApi, 'questions').mockResolvedValue([
      row(),
      row({ id: 'q2', title: 'Tối ưu truy vấn', tags: ['SQL'], type: 'SQL', difficulty: 'HARD' }),
    ]);
    const user = userEvent.setup();
    render(<InterviewerQuestionList token="tok" />);
    await screen.findByText('Tổng hai số');
    const search = screen.getByLabelText('Tìm theo tiêu đề hoặc thẻ');
    await user.type(search, 'tong hai');
    expect(screen.queryByText('Tối ưu truy vấn')).not.toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'sql');
    expect(screen.queryByText('Tổng hai số')).not.toBeInTheDocument();
    expect(screen.getByText('Tối ưu truy vấn')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Độ khó'), 'EASY');
    expect(screen.getByText('Không có câu hỏi nào khớp.')).toBeInTheDocument();
  });

  it('lỗi tải: báo lỗi và thử lại được', async () => {
    const list = vi.spyOn(interviewerApi, 'questions').mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([row()]);
    render(<InterviewerQuestionList token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Tổng hai số')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });
});

describe('InterviewerQuestionEditor (màn 8)', () => {
  it('đề đang tắt: sửa và lưu qua API phỏng vấn viên, không gọi API quản trị, không có nút bật/tắt', async () => {
    vi.spyOn(interviewerApi, 'question').mockResolvedValue(detail());
    const save = vi.spyOn(interviewerApi, 'replaceQuestion').mockResolvedValue(detail({ title: 'Đã sửa' }));
    const adminTracks = vi.spyOn(adminApi, 'tracks');
    const adminSave = vi.spyOn(adminApi, 'replaceQuestion');
    const user = userEvent.setup();
    render(<InterviewerQuestionEditor token="tok" questionId="q1" onCreated={() => {}} />);
    const title = await screen.findByLabelText('Tiêu đề');
    expect(await screen.findByLabelText('Lập trình viên Backend')).toBeChecked();
    expect(screen.queryByRole('button', { name: /Bật đề|Tắt đề/ })).not.toBeInTheDocument();
    await user.clear(title);
    await user.type(title, 'Đã sửa');
    await user.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText(/Đã lưu/)).toBeInTheDocument();
    expect(save).toHaveBeenCalledWith('tok', 'q1', expect.objectContaining({ title: 'Đã sửa' }));
    expect(adminTracks).not.toHaveBeenCalled();
    expect(adminSave).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: /Ngân hàng câu hỏi/ })).toHaveAttribute('href', '/phong-van/cau-hoi');
  });

  it('đề đang bật: khóa nội dung, nói rõ lý do, không có nút Lưu', async () => {
    vi.spyOn(interviewerApi, 'question').mockResolvedValue(detail({ active: true, verifiedAt: '2026-12-16T00:00:00.000Z' }));
    render(<InterviewerQuestionEditor token="tok" questionId="q1" onCreated={() => {}} />);
    expect(await screen.findByText(/chỉ quản trị viên sửa được/)).toBeInTheDocument();
    expect(screen.getByLabelText('Tiêu đề')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
  });
});
