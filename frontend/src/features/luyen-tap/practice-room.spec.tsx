import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, practiceApi, type TurnDone } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setParams } from '@/test/mocks';
import { me, session } from './fixtures';
import { PracticeRoom, RETRY_DELAY_MS, setupKey } from './practice-room';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

beforeEach(() => {
  resetNavigation();
  setParams({ id: 's1' });
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'get').mockResolvedValue(session());
});

afterEach(() => {
  vi.useRealTimers();
});

const afterAnswer = session({
  currentQuestion: 1,
  turns: [
    ...session().turns,
    { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Là kiểu thiết kế API', createdAt: 'x' },
    { seq: 3, speaker: 'AI', kind: 'FOLLOW_UP', questionIndex: 1, text: 'Cho ví dụ?', createdAt: 'x' },
  ],
});

const doneOf = (over: Partial<TurnDone> = {}): TurnDone => ({
  turnId: 't3',
  kind: 'FOLLOW_UP',
  questionIndex: 1,
  sessionStatus: 'IN_PROGRESS',
  text: 'Cho ví dụ?',
  ...over,
});

/** Stream giả điều khiển tay: đẩy từng mẩu, rồi xong hoặc lỗi. Ghi lại signal để kiểm việc hủy. */
function controlledStream() {
  let onDelta: (t: string) => void = () => {};
  let resolve: (d: TurnDone) => void = () => {};
  let reject: (e: unknown) => void = () => {};
  let signal: AbortSignal | undefined;
  const impl = (_tok: string, _id: string, ...rest: unknown[]) => {
    // answerStream(tok, id, text, onDelta, signal) / opening(tok, id, onDelta, signal)
    const fnIndex = typeof rest[0] === 'function' ? 0 : 1;
    onDelta = rest[fnIndex] as (t: string) => void;
    signal = rest[fnIndex + 1] as AbortSignal | undefined;
    return new Promise<TurnDone>((res, rej) => {
      resolve = res;
      reject = rej;
      signal?.addEventListener('abort', () => rej(new ApiError(0, ['Đã hủy.'], 'ABORTED')));
    });
  };
  return {
    impl,
    delta: (t: string) => act(() => onDelta(t)),
    done: (d: TurnDone) => act(async () => resolve(d)),
    fail: (e: unknown) => act(async () => reject(e)),
    signal: () => signal,
  };
}

async function typeAndSend(text: string) {
  await userEvent.type(await screen.findByLabelText('Câu trả lời của bạn'), text);
  await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));
}

describe('PracticeRoom (/luyen-tap/[id])', () => {
  it('hiện câu hỏi của AI và tiến độ Câu 1/3', async () => {
    render(<PracticeRoom />);
    expect(await screen.findByText('REST là gì?')).toBeInTheDocument();
    expect(screen.getByText('Câu 1/3')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  it('FR-07 T7: gửi câu trả lời → "AI đang suy nghĩ" tới mẩu đầu; bong bóng dài dần (aria-busy); done thay bằng lượt đã lưu', async () => {
    const s = controlledStream();
    const answer = vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    render(<PracticeRoom />);
    await typeAndSend('Là kiểu thiết kế API');

    expect(answer).toHaveBeenCalledWith('tok', 's1', 'Là kiểu thiết kế API', expect.any(Function), expect.any(AbortSignal));
    expect(screen.getByText('Là kiểu thiết kế API')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('AI đang suy nghĩ');
    expect(screen.getByLabelText('Câu trả lời của bạn')).toHaveValue('');

    await s.delta('Cho ');
    expect(screen.queryByText('AI đang suy nghĩ…')).toBeNull();
    const live = screen.getByTestId('ai-dang-viet');
    expect(live).toHaveAttribute('aria-busy', 'true');
    expect(live).toHaveTextContent('Cho');
    await s.delta('ví dụ?');
    expect(screen.getByTestId('ai-dang-viet')).toHaveTextContent('Cho ví dụ?');

    vi.mocked(practiceApi.get).mockResolvedValue(afterAnswer);
    await s.done(doneOf());
    expect(await screen.findByText('Cho ví dụ?')).toBeInTheDocument();
    expect(screen.queryByTestId('ai-dang-viet')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('FR-07 T7: done lượt câu chính mới → cập nhật "Câu x/n" theo buổi tải lại', async () => {
    const s = controlledStream();
    vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    render(<PracticeRoom />);
    await typeAndSend('Trả lời câu 1');
    vi.mocked(practiceApi.get).mockResolvedValue(
      session({
        currentQuestion: 2,
        turns: [
          ...session().turns,
          { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Trả lời câu 1', createdAt: 'x' },
          { seq: 3, speaker: 'AI', kind: 'QUESTION', questionIndex: 2, text: 'HTTP là gì?', createdAt: 'x' },
        ],
      }),
    );
    await s.done(doneOf({ kind: 'QUESTION', questionIndex: 2, text: 'HTTP là gì?' }));
    expect(await screen.findByText('Câu 2/3')).toBeInTheDocument();
  });

  it('không gửi câu trả lời rỗng', async () => {
    const answer = vi.spyOn(practiceApi, 'answerStream');
    render(<PracticeRoom />);
    await screen.findByText('REST là gì?');
    expect(screen.getByRole('button', { name: 'Gửi' })).toBeDisabled();
    expect(answer).not.toHaveBeenCalled();
  });

  it('FR-07 T7: lỗi giữa stream → bỏ bong bóng dở, giữ câu trả lời, "Thử lại" gửi lại', async () => {
    const first = controlledStream();
    const second = controlledStream();
    const answer = vi
      .spyOn(practiceApi, 'answerStream')
      .mockImplementationOnce(first.impl)
      .mockImplementationOnce(second.impl);
    render(<PracticeRoom />);
    await typeAndSend('Là kiểu thiết kế API');
    await first.delta('Cho ');
    await first.fail(new ApiError(503, ['AI đang bận hoặc phản hồi quá lâu. Bạn thử lại nhé.'], 'AI_UNAVAILABLE'));

    expect(await screen.findByText(/AI đang bận/)).toBeInTheDocument();
    expect(screen.queryByTestId('ai-dang-viet')).toBeNull();
    expect(screen.getByLabelText('Câu trả lời của bạn')).toHaveValue('Là kiểu thiết kế API');

    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(answer).toHaveBeenCalledTimes(2);
    vi.mocked(practiceApi.get).mockResolvedValue(afterAnswer);
    await second.done(doneOf());
    expect(await screen.findByText('Cho ví dụ?')).toBeInTheDocument();
    expect(screen.queryByText(/AI đang bận/)).toBeNull();
  });

  it('FR-07 T7: AI_INVALID → thông báo riêng: câu trả lời chưa được lưu, bấm Thử lại', async () => {
    vi.spyOn(practiceApi, 'answerStream').mockRejectedValue(new ApiError(503, ['AI trả kết quả không hợp lệ.'], 'AI_INVALID'));
    render(<PracticeRoom />);
    await typeAndSend('Trả lời');
    expect(await screen.findByText(/AI trả lời sai định dạng nên lượt này chưa được lưu/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('FR-07 T7: lượt AI là CLOSING → tự gọi /end rồi sang trang nhận xét', async () => {
    vi.spyOn(practiceApi, 'answerStream').mockResolvedValue(doneOf({ kind: 'CLOSING', text: 'Cảm ơn bạn.' }));
    const end = vi.spyOn(practiceApi, 'end').mockResolvedValue(session({ status: 'COMPLETED' }));
    vi.mocked(practiceApi.get).mockResolvedValueOnce(session()).mockResolvedValue(
      session({
        turns: [
          ...session().turns,
          { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 3, text: 'Xong', createdAt: 'x' },
          { seq: 3, speaker: 'AI', kind: 'CLOSING', questionIndex: 3, text: 'Cảm ơn bạn.', createdAt: 'x' },
        ],
      }),
    );
    render(<PracticeRoom />);
    await typeAndSend('Xong');
    await vi.waitFor(() => expect(end).toHaveBeenCalledWith('tok', 's1'));
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet'));
  });

  it('FR-07 T7: mở lại trang khi lượt cuối là CLOSING, buổi IN_PROGRESS → tự gọi /end', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(
      session({
        turns: [
          ...session().turns,
          { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 3, text: 'Xong', createdAt: 'x' },
          { seq: 3, speaker: 'AI', kind: 'CLOSING', questionIndex: 3, text: 'Cảm ơn bạn.', createdAt: 'x' },
        ],
      }),
    );
    const end = vi.spyOn(practiceApi, 'end').mockResolvedValue(session({ status: 'COMPLETED' }));
    render(<PracticeRoom />);
    expect(await screen.findByRole('status')).toHaveTextContent('Đang chấm điểm');
    await vi.waitFor(() => expect(end).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet'));
  });

  it('FR-07 T7: chấm tự động lỗi → báo và cho "Thử lại"', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(
      session({ turns: [{ seq: 1, speaker: 'AI', kind: 'CLOSING', questionIndex: 1, text: 'Cảm ơn bạn.', createdAt: 'x' }] }),
    );
    const end = vi
      .spyOn(practiceApi, 'end')
      .mockRejectedValueOnce(new ApiError(503, ['AI đang bận']))
      .mockResolvedValueOnce(session({ status: 'COMPLETED' }));
    render(<PracticeRoom />);
    expect(await screen.findByText('AI đang bận')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() => expect(end).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet'));
  });

  it('FR-07 T7: buổi 0 lượt → tự gọi /opening, hiện dần câu đầu, xong thì tải lại buổi', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    const s = controlledStream();
    const opening = vi.spyOn(practiceApi, 'opening').mockImplementation(s.impl);
    render(<PracticeRoom />);
    await vi.waitFor(() => expect(opening).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('status')).toHaveTextContent('AI đang suy nghĩ');
    await s.delta('REST ');
    expect(screen.getByTestId('ai-dang-viet')).toHaveTextContent('REST');
    vi.mocked(practiceApi.get).mockResolvedValue(session());
    await s.done(doneOf({ kind: 'QUESTION', text: 'REST là gì?' }));
    expect(await screen.findByText('REST là gì?')).toBeInTheDocument();
    expect(screen.getByText('Câu 1/3')).toBeInTheDocument();
    expect(opening).toHaveBeenCalledTimes(1);
  });

  it('FR-07 T7: /opening lỗi → báo rõ; "Thử lại" tạo buổi mới cùng thiết lập (lấy từ trang thiết lập) rồi chuyển sang', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0, hasJd: true }));
    vi.spyOn(practiceApi, 'opening').mockRejectedValue(new ApiError(503, ['AI đang bận hoặc phản hồi quá lâu. Bạn thử lại nhé.'], 'AI_UNAVAILABLE'));
    const input = { trackId: 't-be', level: 'fresher', language: 'vi' as const, mainQuestionCount: 3, jdText: 'JD mẫu' };
    sessionStorage.setItem(setupKey('s1'), JSON.stringify(input));
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 's2' }));
    render(<PracticeRoom />);
    expect(await screen.findByText(/Chưa tạo được câu hỏi đầu/)).toBeInTheDocument();
    expect(screen.getByText(/AI đang bận/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(create).toHaveBeenCalledWith('tok', input);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s2'));
  });

  it('FR-07 T7: /opening lỗi, thiếu thiết lập đã lưu → tạo lại từ thông tin buổi; 429 thì báo câu của server', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    vi.spyOn(practiceApi, 'opening').mockRejectedValue(new ApiError(503, ['AI đang bận'], 'AI_UNAVAILABLE'));
    const create = vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 3 buổi hôm nay.']));
    render(<PracticeRoom />);
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    expect(create).toHaveBeenCalledWith('tok', { trackId: 't-be', level: 'fresher', language: 'vi', mainQuestionCount: 3 });
    expect(await screen.findByText('Bạn đã dùng hết 3 buổi hôm nay.')).toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('FR-07 T7: /opening 409 (đang có lời gọi khác) → đợi rồi tải lại buổi, không báo lỗi', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    const opening = vi.spyOn(practiceApi, 'opening').mockRejectedValue(new ApiError(409, ['Đang có lượt hỏi khác']));
    render(<PracticeRoom />);
    await vi.waitFor(() => expect(opening).toHaveBeenCalledTimes(1));
    vi.mocked(practiceApi.get).mockResolvedValue(session());
    await act(async () => vi.advanceTimersByTimeAsync(RETRY_DELAY_MS + 50));
    expect(await screen.findByText('REST là gì?')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(opening).toHaveBeenCalledTimes(1);
  });

  it('FR-07 T7: answers 409 "Câu hỏi đầu đang được tạo" → đợi rồi tải lại, không gợi ý Kết thúc', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(practiceApi, 'answerStream').mockRejectedValue(new ApiError(409, ['Câu hỏi đầu đang được tạo, bạn đợi chút nhé.']));
    render(<PracticeRoom />);
    await typeAndSend('Trả lời');
    expect(await screen.findByText(/Câu hỏi đầu đang được tạo/)).toBeInTheDocument();
    expect(screen.queryByText(/Kết thúc buổi để/)).toBeNull();
    const calls = vi.mocked(practiceApi.get).mock.calls.length;
    await act(async () => vi.advanceTimersByTimeAsync(RETRY_DELAY_MS + 50));
    await vi.waitFor(() => expect(vi.mocked(practiceApi.get).mock.calls.length).toBeGreaterThan(calls));
  });

  it('FR-07 T7: "Kết thúc" giữa stream → hủy stream, /end 409 thì đợi rồi gọi lại', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const s = controlledStream();
    vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    const end = vi
      .spyOn(practiceApi, 'end')
      .mockRejectedValueOnce(new ApiError(409, ['Buổi đang bận, thử lại sau giây lát.']))
      .mockResolvedValueOnce(session({ status: 'COMPLETED' }));
    render(<PracticeRoom />);
    await typeAndSend('Trả lời dở');
    await s.delta('Câu ');
    await userEvent.click(screen.getByRole('button', { name: 'Kết thúc buổi' }));
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc buổi luyện?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc và chấm điểm' }));

    expect(s.signal()?.aborted).toBe(true);
    await vi.waitFor(() => expect(end).toHaveBeenCalledTimes(1));
    await act(async () => vi.advanceTimersByTimeAsync(RETRY_DELAY_MS + 50));
    await vi.waitFor(() => expect(end).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet'));
    expect(screen.queryByText('Đã hủy.')).toBeNull();
  });

  it('kết thúc sớm: hỏi xác nhận, chấm điểm rồi chuyển sang nhận xét', async () => {
    const end = vi.spyOn(practiceApi, 'end').mockResolvedValue(session({ status: 'COMPLETED' }));
    render(<PracticeRoom />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kết thúc buổi' }));
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc buổi luyện?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc và chấm điểm' }));
    expect(end).toHaveBeenCalledWith('tok', 's1');
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet'));
  });

  it('buổi đã bỏ dở: báo, không cho trả lời', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ status: 'ABANDONED' }));
    render(<PracticeRoom />);
    expect(await screen.findByText(/Buổi luyện này đã dừng/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Câu trả lời của bạn')).toBeNull();
  });

  it('không tìm thấy buổi (404): báo và có đường về danh sách', async () => {
    vi.mocked(practiceApi.get).mockRejectedValue(new ApiError(404, ['Không tìm thấy buổi luyện']));
    render(<PracticeRoom />);
    expect(await screen.findByText('Không tìm thấy buổi luyện')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Về danh sách buổi/ })).toHaveAttribute('href', '/luyen-tap');
  });
});
