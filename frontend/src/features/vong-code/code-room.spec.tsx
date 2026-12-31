import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, codeApi, practiceApi, type TurnDone } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setParams } from '@/test/mocks';
import { me } from '../luyen-tap/fixtures';
import { PracticeRoom } from '../luyen-tap/practice-room';
import { setOnline } from '@/test/mang';
import { codeSession, problem, runOutcome, submitOutcome } from './fixtures';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

// CodeMirror không chạy được trong jsdom: thay bằng ô chữ thường, giữ cùng giao diện props.
vi.mock('./code-editor', () => ({
  CodeEditor: ({ value, onChange, readOnly, label }: { value: string; onChange: (v: string) => void; readOnly?: boolean; label: string }) => (
    <textarea aria-label={label} value={value} readOnly={readOnly} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const firstQuestion: TurnDone = { turnId: 't1', kind: 'QUESTION', questionIndex: 1, sessionStatus: 'IN_PROGRESS', text: 'Vì sao bạn đọc cả dòng?' };

beforeEach(() => {
  resetNavigation();
  setParams({ id: 's1' });
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'get').mockResolvedValue(codeSession());
  vi.spyOn(codeApi, 'problem').mockResolvedValue(problem());
});

async function editor() {
  return screen.findByLabelText('Code của bạn');
}

describe('Phòng vòng code (/luyen-tap/[id], buổi CODE)', () => {
  it('hiện đề, test công khai, số test ẩn và code khởi đầu', async () => {
    render(<PracticeRoom />);
    expect(await screen.findByRole('heading', { name: 'Tổng hai số' })).toBeInTheDocument();
    expect(screen.getByText('Đọc hai số nguyên a, b. In ra a + b.')).toBeInTheDocument();
    expect(screen.getByText('-5 5')).toBeInTheDocument();
    expect(screen.getByText(/2 test ẩn/)).toBeInTheDocument();
    expect(await editor()).toHaveValue('a, b = map(int, input().split())\n');
    expect(screen.getByText('Python')).toBeInTheDocument();
    expect(screen.getByText('Đã chạy 0/30 lần')).toBeInTheDocument();
  });

  it('chạy thử: gửi code đang viết, hiện "1/2 test đạt", output thật và stderr', async () => {
    const run = vi.spyOn(codeApi, 'run').mockResolvedValue(runOutcome);
    render(<PracticeRoom />);
    const ed = await editor();
    await userEvent.clear(ed);
    await userEvent.type(ed, 'print(3)');
    await userEvent.click(screen.getByRole('button', { name: 'Chạy thử' }));

    expect(run).toHaveBeenCalledWith('tok', 's1', 'print(3)');
    const results = await screen.findByRole('region', { name: 'Kết quả' });
    expect(within(results).getByText('1/2 test đạt')).toBeInTheDocument();
    expect(within(results).getByText('Đạt')).toBeInTheDocument();
    expect(within(results).getByText('Lỗi')).toBeInTheDocument();
    expect(within(results).getByText('ValueError: bad input')).toBeInTheDocument();
    expect(screen.getByText('Đã chạy 1/30 lần')).toBeInTheDocument();
  });

  it('đang chạy: nút bị khóa và hiện "Đang chạy…"', async () => {
    vi.spyOn(codeApi, 'run').mockImplementation(() => new Promise(() => {}));
    render(<PracticeRoom />);
    await editor();
    await userEvent.click(screen.getByRole('button', { name: 'Chạy thử' }));
    expect(screen.getByRole('button', { name: /Đang chạy/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeDisabled();
  });

  it('hết lượt chạy (429): hiện câu báo của backend', async () => {
    vi.spyOn(codeApi, 'run').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 30 lần chạy thử của buổi này.']));
    render(<PracticeRoom />);
    await editor();
    await userEvent.click(screen.getByRole('button', { name: 'Chạy thử' }));
    expect(await screen.findByText('Bạn đã dùng hết 30 lần chạy thử của buổi này.')).toBeInTheDocument();
  });

  it('nộp bài: xác nhận một lần, khóa code, hiện kết quả (test ẩn chỉ trạng thái), rồi AI hỏi câu đầu qua stream', async () => {
    const submit = vi.spyOn(codeApi, 'submit').mockResolvedValue(submitOutcome);
    let finish: (t: TurnDone) => void = () => {};
    const opening = vi.spyOn(practiceApi, 'opening').mockImplementation((_t, _id, onDelta) => {
      onDelta('Vì sao bạn ');
      return new Promise<TurnDone>((r) => (finish = r));
    });
    render(<PracticeRoom />);
    await editor();
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    const dialog = screen.getByRole('dialog', { name: 'Nộp bài?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Nộp bài' }));

    expect(submit).toHaveBeenCalledWith('tok', 's1', 'a, b = map(int, input().split())\n');
    const results = await screen.findByRole('region', { name: 'Kết quả' });
    expect(within(results).getByText('3/4 test đạt')).toBeInTheDocument();
    expect(within(results).getByText('Test ẩn 2')).toBeInTheDocument();
    expect(within(results).getByText('Quá thời gian')).toBeInTheDocument();
    expect(await editor()).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Chạy thử' })).toBeNull();

    expect(opening).toHaveBeenCalledWith('tok', 's1', expect.any(Function));
    expect(await screen.findByText('Vì sao bạn')).toBeInTheDocument();
    vi.spyOn(practiceApi, 'get').mockResolvedValue(
      codeSession({
        currentQuestion: 1,
        turns: [{ seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: firstQuestion.text, createdAt: 'x' }],
      }),
    );
    await act(async () => finish(firstQuestion));
    expect(await screen.findByText('Vì sao bạn đọc cả dòng?')).toBeInTheDocument();
    expect(screen.getByLabelText('Câu trả lời của bạn')).toBeEnabled();
  });

  it('trả lời AI qua stream; lượt cuối CLOSING → nhắc bấm Kết thúc buổi', async () => {
    const asked = codeSession({
      currentQuestion: 1,
      turns: [{ seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: 'Vì sao bạn đọc cả dòng?', createdAt: 'x' }],
    });
    vi.spyOn(practiceApi, 'get').mockResolvedValue(asked);
    vi.spyOn(codeApi, 'problem').mockResolvedValue(problem({ submission: { ...submitOutcome, code: 'print(3)' } }));
    const answer = vi.spyOn(practiceApi, 'answerStream').mockImplementation(async (_t, _id, _text, onDelta) => {
      onDelta('Cảm ơn bạn.');
      return { turnId: 't3', kind: 'CLOSING', questionIndex: 3, sessionStatus: 'IN_PROGRESS', text: 'Cảm ơn bạn.' };
    });
    render(<PracticeRoom />);
    await userEvent.type(await screen.findByLabelText('Câu trả lời của bạn'), 'Để tách hai số');
    vi.spyOn(practiceApi, 'get').mockResolvedValue(
      codeSession({
        currentQuestion: 3,
        turns: [
          ...asked.turns,
          { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Để tách hai số', createdAt: 'x' },
          { seq: 3, speaker: 'AI', kind: 'CLOSING', questionIndex: 3, text: 'Cảm ơn bạn.', createdAt: 'x' },
        ],
      }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    expect(answer).toHaveBeenCalledWith('tok', 's1', 'Để tách hai số', expect.any(Function));
    expect(await screen.findByText(/AI đã kết thúc phần hỏi/)).toBeInTheDocument();
  });

  it('đã nộp nhưng AI chưa hỏi (tải lại trang giữa chừng): tự gọi /opening', async () => {
    vi.spyOn(codeApi, 'problem').mockResolvedValue(problem({ submission: { ...submitOutcome, code: 'print(3)' } }));
    const opening = vi.spyOn(practiceApi, 'opening').mockResolvedValue(firstQuestion);
    render(<PracticeRoom />);
    expect(await editor()).toHaveValue('print(3)');
    await waitFor(() => expect(opening).toHaveBeenCalledTimes(1));
  });

  it('AI lỗi ở câu đầu: hiện lỗi và nút Thử lại gọi lại /opening', async () => {
    vi.spyOn(codeApi, 'problem').mockResolvedValue(problem({ submission: { ...submitOutcome, code: 'print(3)' } }));
    const opening = vi
      .spyOn(practiceApi, 'opening')
      .mockRejectedValueOnce(new ApiError(503, ['AI đang bận, thử lại sau ít phút.'], 'AI_UNAVAILABLE'))
      .mockResolvedValueOnce(firstQuestion);
    render(<PracticeRoom />);
    expect(await screen.findByText('AI đang bận, thử lại sau ít phút.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(opening).toHaveBeenCalledTimes(2);
  });

  it('bản nháp: code đang viết lưu trong sessionStorage, tải lại vẫn còn; nộp xong thì xóa', async () => {
    const view = render(<PracticeRoom />);
    const ed = await editor();
    await userEvent.clear(ed);
    await userEvent.type(ed, 'print(42)');
    view.unmount();

    render(<PracticeRoom />);
    expect(await editor()).toHaveValue('print(42)');

    vi.spyOn(codeApi, 'submit').mockResolvedValue(submitOutcome);
    vi.spyOn(practiceApi, 'opening').mockResolvedValue(firstQuestion);
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Nộp bài' }));
    await screen.findByText('3/4 test đạt');
    expect(Object.keys(sessionStorage).filter((k) => k.includes('s1'))).toEqual([]);
  });

  it('nhãn "Đã lưu tạm": chỉ hiện khi nháp thực sự đã ghi; mở lại có nháp thì hiện; nộp xong thì ẩn', async () => {
    const view = render(<PracticeRoom />);
    const ed = await editor();
    expect(screen.queryByText('Đã lưu tạm')).toBeNull();
    await userEvent.type(ed, 'x');
    expect(screen.getByText('Đã lưu tạm')).toBeInTheDocument();
    view.unmount();

    render(<PracticeRoom />);
    await editor();
    expect(screen.getByText('Đã lưu tạm')).toBeInTheDocument();
    vi.spyOn(codeApi, 'submit').mockResolvedValue(submitOutcome);
    vi.spyOn(practiceApi, 'opening').mockResolvedValue(firstQuestion);
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Nộp bài' }));
    await screen.findByText('3/4 test đạt');
    expect(screen.queryByText('Đã lưu tạm')).toBeNull();
  });

  it('trình duyệt chặn lưu (hoặc hết chỗ): không hiện "Đã lưu tạm", vẫn viết code được', async () => {
    render(<PracticeRoom />);
    const ed = await editor();
    await userEvent.type(ed, 'x');
    expect(screen.getByText('Đã lưu tạm')).toBeInTheDocument();
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('đầy', 'QuotaExceededError');
    });
    await userEvent.type(ed, 'y');
    expect(screen.queryByText('Đã lưu tạm')).toBeNull();
    expect(ed).toHaveValue('a, b = map(int, input().split())\nxy');
    full.mockRestore();
  });

  it('không có nháp: dùng code của lần chạy thử gần nhất', async () => {
    vi.spyOn(codeApi, 'problem').mockResolvedValue(problem({ lastRunCode: 'print(1)' }));
    render(<PracticeRoom />);
    expect(await editor()).toHaveValue('print(1)');
  });

  it('tải lại trang: hiện lại kết quả lần chạy thử gần nhất', async () => {
    vi.spyOn(codeApi, 'problem').mockResolvedValue(problem({ lastRunCode: 'print(1)', runsUsed: 1, lastRun: runOutcome }));
    render(<PracticeRoom />);
    const results = await screen.findByRole('region', { name: 'Kết quả' });
    expect(within(results).getByText('1/2 test đạt')).toBeInTheDocument();
    expect(within(results).getByText('ValueError: bad input')).toBeInTheDocument();
  });

  it('buổi đã dừng (bỏ dở): báo rõ, không còn nút chạy hay nộp, có link luyện buổi mới', async () => {
    vi.spyOn(practiceApi, 'get').mockResolvedValue(codeSession({ status: 'ABANDONED' }));
    render(<PracticeRoom />);
    expect(await screen.findByText(/Buổi vòng code này đã dừng/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Chạy thử' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nộp bài' })).toBeNull();
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByLabelText('Code của bạn')).toHaveAttribute('readonly');
    expect(screen.getByRole('link', { name: 'Luyện buổi mới' })).toHaveAttribute('href', '/luyen-tap/thiet-lap');
  });

  it('đồng hồ: hiện thời gian còn lại; 5 phút cuối có nhắc', async () => {
    vi.spyOn(codeApi, 'problem').mockResolvedValue(problem({ deadlineAt: new Date(Date.now() + 4 * 60_000 + 30_000).toISOString() }));
    render(<PracticeRoom />);
    expect(await screen.findByRole('timer')).toHaveTextContent(/04:(30|29)/);
    expect(screen.getByText(/Còn dưới 5 phút/)).toBeInTheDocument();
  });

  it('hết giờ chưa nộp: tự nộp bản code đang có', async () => {
    vi.spyOn(codeApi, 'problem').mockResolvedValue(problem({ deadlineAt: new Date(Date.now() - 1000).toISOString() }));
    const submit = vi.spyOn(codeApi, 'submit').mockResolvedValue(submitOutcome);
    vi.spyOn(practiceApi, 'opening').mockResolvedValue(firstQuestion);
    render(<PracticeRoom />);
    await waitFor(() => expect(submit).toHaveBeenCalledWith('tok', 's1', 'a, b = map(int, input().split())\n'));
    expect(submit).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Hết giờ, bài đã được tự nộp/)).toBeInTheDocument();
  });

  it('kết thúc khi chưa nộp: cảnh báo không có nhận xét, kết thúc xong về danh sách', async () => {
    const end = vi.spyOn(practiceApi, 'end').mockResolvedValue(codeSession({ status: 'ABANDONED' }));
    render(<PracticeRoom />);
    await editor();
    await userEvent.click(screen.getByRole('button', { name: 'Kết thúc buổi' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Bạn chưa nộp bài');
    await userEvent.click(within(dialog).getByRole('button', { name: /Kết thúc/ }));
    expect(end).toHaveBeenCalledWith('tok', 's1');
    expect(router.replace).toHaveBeenCalledWith('/luyen-tap');
  });

  it('điện thoại: ba tab Đề / Code / Trao đổi và gợi ý dùng máy tính', async () => {
    render(<PracticeRoom />);
    await editor();
    const tabs = screen.getByRole('radiogroup', { name: 'Phần của phòng code' });
    expect(within(tabs).getAllByRole('radio').map((r) => r.textContent)).toEqual(['Đề', 'Code', 'Trao đổi']);
    expect(screen.getByText('Nên dùng máy tính cho vòng code')).toBeInTheDocument();
  });

  it('FR-44: mất mạng → dải báo "Mất kết nối", code đang viết vẫn còn', async () => {
    render(<PracticeRoom />);
    await editor();
    act(() => setOnline(false));
    expect(screen.getByText(/Mất kết nối/)).toBeInTheDocument();
    expect(screen.getAllByText(/Mất kết nối/)).toHaveLength(1);
    expect(screen.getByRole('alert')).toHaveTextContent('Code bạn đã gõ vẫn được giữ');
    act(() => setOnline(true));
    expect(screen.queryByText(/Mất kết nối/)).toBeNull();
  });
});
