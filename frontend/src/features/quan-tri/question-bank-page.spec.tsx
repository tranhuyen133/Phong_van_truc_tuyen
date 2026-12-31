import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, ApiError, type AdminQuestion, type AdminQuestionSummary, type AdminTrack } from '@/lib/api';
import { QuestionEditorView, QuestionListView } from './question-bank-page';

function summary(over: Partial<AdminQuestionSummary> = {}): AdminQuestionSummary {
  return {
    id: 'q1',
    title: 'Tổng hai số',
    type: 'ALGORITHM',
    difficulty: 'EASY',
    tags: ['cơ bản'],
    trackSlugs: ['backend'],
    levels: ['intern', 'fresher'],
    languages: ['javascript', 'python'],
    publicTests: 3,
    hiddenTests: 5,
    sessionCount: 34,
    active: true,
    verifiedAt: null,
    updatedAt: '2026-12-09T03:00:00.000Z',
    inUse: false,
    ...over,
  };
}

function detail(over: Partial<AdminQuestion> = {}): AdminQuestion {
  return {
    id: 'q1',
    title: 'Tổng hai số',
    bodyMd: 'Đọc a, b.\nIn a + b.',
    type: 'ALGORITHM',
    difficulty: 'EASY',
    tags: ['cơ bản'],
    solutionMd: null,
    trackSlugs: ['backend'],
    levels: ['intern'],
    languages: [{ language: 'python', starterCode: '# khởi đầu', referenceCode: 'print(sum(map(int, input().split())))' }],
    tests: [
      { input: '1 2', expectedOutput: '3', isHidden: false },
      { input: '5 5', expectedOutput: '10', isHidden: true },
    ],
    active: false,
    verifiedAt: null,
    updatedAt: '2026-12-16T00:00:00.000Z',
    inUse: false,
    ...over,
  };
}

const TRACKS = [
  { id: 't1', slug: 'backend', nameVi: 'Lập trình viên Backend' },
  { id: 't2', slug: 'frontend', nameVi: 'Lập trình viên Frontend' },
] as AdminTrack[];

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(adminApi, 'tracks').mockResolvedValue(TRACKS);
});

describe('QuestionListView (/quan-tri/de, FR-45)', () => {
  it('bảng đề: loại, độ khó, số test, số buổi, trạng thái; lọc gọi lại API', async () => {
    const list = vi.spyOn(adminApi, 'questions').mockResolvedValue([summary(), summary({ id: 'q2', title: 'Đề mới', active: false })]);
    render(<QuestionListView token="tok" />);
    const table = await screen.findByRole('table', { name: 'Đề vòng code' });
    const row = within(table).getByText('Tổng hai số').closest('tr')!;
    expect(within(row).getByText('Thuật toán')).toBeInTheDocument();
    expect(within(row).getByText('Dễ')).toBeInTheDocument();
    expect(within(row).getByText('3 công khai · 5 ẩn')).toBeInTheDocument();
    expect(within(row).getByText('Đang bật')).toBeInTheDocument();
    expect(within(table).getByText('Chưa kiểm')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Sửa Tổng hai số' })).toHaveAttribute('href', '/quan-tri/de/q1');
    expect(list).toHaveBeenLastCalledWith('tok', {});
    await userEvent.selectOptions(screen.getByLabelText('Loại'), 'SQL');
    await userEvent.selectOptions(screen.getByLabelText('Độ khó'), 'HARD');
    expect(list).toHaveBeenLastCalledWith('tok', { type: 'SQL', difficulty: 'HARD' });
  });
});

describe('QuestionEditorView (soạn đề, FR-45)', () => {
  it('đề chưa kiểm: "Bật đề" khóa kèm lý do; tab "Xem trước" hiện đúng chữ người tìm việc thấy', async () => {
    vi.spyOn(adminApi, 'question').mockResolvedValue(detail());
    render(<QuestionEditorView token="tok" questionId="q1" onCreated={() => {}} />);
    expect(await screen.findByRole('button', { name: 'Bật đề' })).toBeDisabled();
    expect(screen.getByText('Bấm "Chạy thử đáp án" và cho đáp án mẫu qua hết test trước khi bật.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Xem trước' }));
    expect(screen.getByTestId('xem-truoc')).toHaveTextContent('Đọc a, b. In a + b.');
    expect(screen.queryByLabelText('Nội dung đề')).not.toBeInTheDocument();
  });

  it('chạy thử: hiện x/y test qua và test sai (input, mong đợi, thực tế); qua hết thì bật được', async () => {
    vi.spyOn(adminApi, 'question').mockResolvedValue(detail());
    vi.spyOn(adminApi, 'verifyQuestion')
      .mockResolvedValueOnce({
        ok: false,
        verifiedAt: null,
        languages: [
          {
            language: 'python',
            passed: 1,
            total: 2,
            results: [
              { input: '1 2', expectedOutput: '3', isHidden: false, status: 'PASSED', stdout: '3\n', stderr: '', timeMs: 3 },
              { input: '5 5', expectedOutput: '10', isHidden: true, status: 'WRONG_ANSWER', stdout: '55\n', stderr: '', timeMs: 3 },
            ],
          },
        ],
      })
      .mockResolvedValueOnce({ ok: true, verifiedAt: '2026-12-16T01:00:00.000Z', languages: [{ language: 'python', passed: 2, total: 2, results: [] }] });
    const activate = vi.spyOn(adminApi, 'setQuestionActive').mockResolvedValue(detail({ active: true, verifiedAt: '2026-12-16T01:00:00.000Z' }));
    render(<QuestionEditorView token="tok" questionId="q1" onCreated={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Chạy thử đáp án' }));
    const result = await screen.findByRole('region', { name: 'Kết quả chạy thử' });
    expect(within(result).getByText('Python: 1/2 test qua')).toBeInTheDocument();
    expect(within(result).getByText('55')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Chạy thử đáp án' }));
    expect(await within(result).findByText('Python: 2/2 test qua')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Bật đề' }));
    expect(activate).toHaveBeenCalledWith('tok', 'q1', true);
    expect(await screen.findByRole('button', { name: 'Tắt đề' })).toBeEnabled();
  });

  it('sửa nội dung: có thay đổi chưa lưu thì khóa "Chạy thử"; lưu gửi đủ nội dung; 409 hiện đúng câu server', async () => {
    vi.spyOn(adminApi, 'question').mockResolvedValue(detail());
    const put = vi
      .spyOn(adminApi, 'replaceQuestion')
      .mockRejectedValueOnce(new ApiError(409, ['Đề đang có buổi làm dở nên chưa sửa nội dung được. Bạn vẫn tắt đề được.']))
      .mockResolvedValueOnce(detail({ title: 'Tổng hai số nguyên' }));
    render(<QuestionEditorView token="tok" questionId="q1" onCreated={() => {}} />);
    const title = await screen.findByLabelText('Tiêu đề');
    await userEvent.clear(title);
    await userEvent.type(title, 'Tổng hai số nguyên');
    expect(screen.getByRole('button', { name: 'Chạy thử đáp án' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Thêm test' }));
    await userEvent.type(screen.getByLabelText('Input test 3'), '0 0');
    await userEvent.type(screen.getByLabelText('Output mong đợi test 3'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Xóa test 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Đề đang có buổi làm dở nên chưa sửa nội dung được. Bạn vẫn tắt đề được.')).toBeInTheDocument();
    expect(put).toHaveBeenCalledWith('tok', 'q1', expect.objectContaining({
      title: 'Tổng hai số nguyên',
      tests: [
        { input: '1 2', expectedOutput: '3', isHidden: false },
        { input: '0 0', expectedOutput: '0', isHidden: false },
      ],
    }));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Đã lưu đề. Bấm "Chạy thử đáp án" trước khi bật.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chạy thử đáp án' })).toBeEnabled();
  });

  it('đề đang được dùng: cảnh báo, ô nội dung chỉ đọc, vẫn tắt được', async () => {
    vi.spyOn(adminApi, 'question').mockResolvedValue(detail({ inUse: true, active: true, verifiedAt: '2026-12-16T01:00:00.000Z' }));
    render(<QuestionEditorView token="tok" questionId="q1" onCreated={() => {}} />);
    expect(await screen.findByText('Đề đang có buổi làm dở: chưa sửa nội dung được. Bạn vẫn tắt đề được.')).toBeInTheDocument();
    expect(screen.getByLabelText('Tiêu đề')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tắt đề' })).toBeEnabled();
  });

  it('đề mới: thiếu đáp án mẫu báo lỗi, không gọi API; đủ thì tạo rồi mở trang sửa', async () => {
    const create = vi.spyOn(adminApi, 'createQuestion').mockResolvedValue(detail({ id: 'moi' }));
    const onCreated = vi.fn();
    render(<QuestionEditorView token="tok" onCreated={onCreated} />);
    await userEvent.type(await screen.findByLabelText('Tiêu đề'), 'Đảo chuỗi');
    await userEvent.type(screen.getByLabelText('Nội dung đề'), 'In chuỗi đảo ngược.');
    await userEvent.click(screen.getByLabelText('Lập trình viên Backend'));
    await userEvent.click(screen.getByLabelText('Intern'));
    await userEvent.type(screen.getByLabelText('Input test 1'), 'abc');
    await userEvent.type(screen.getByLabelText('Output mong đợi test 1'), 'cba');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(await screen.findByText('Nhập đáp án mẫu cho Python.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    // `[[` là cách gõ một dấu `[` trong user-event.
    await userEvent.type(screen.getByLabelText('Đáp án mẫu (Python)'), 'print(input()[[::-1])');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(create).toHaveBeenCalledWith('tok', expect.objectContaining({
      title: 'Đảo chuỗi',
      trackSlugs: ['backend'],
      levels: ['intern'],
      languages: [{ language: 'python', starterCode: '', referenceCode: 'print(input()[::-1])' }],
      tests: [{ input: 'abc', expectedOutput: 'cba', isHidden: false }],
    }));
    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith('moi'));
  });
});
