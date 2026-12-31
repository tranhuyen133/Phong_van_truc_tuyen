import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, practiceApi, type TurnDone } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setParams } from '@/test/mocks';
import { setOnline } from '@/test/mang';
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
  setOnline(true, false);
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
    // Server đã xóa buổi 0 lượt (spec Q6): tải lại thấy 404 → tạo buổi mới.
    vi.mocked(practiceApi.get).mockRejectedValue(new ApiError(404, ['Không tìm thấy buổi luyện']));
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(create).toHaveBeenCalledWith('tok', input);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s2'));
  });

  it('FR-07 T7: /opening lỗi, thiếu thiết lập đã lưu → tạo lại từ thông tin buổi; 429 thì báo câu của server', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    vi.spyOn(practiceApi, 'opening').mockRejectedValue(new ApiError(503, ['AI đang bận'], 'AI_UNAVAILABLE'));
    const create = vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 3 buổi hôm nay.']));
    render(<PracticeRoom />);
    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    vi.mocked(practiceApi.get).mockRejectedValue(new ApiError(404, ['Không tìm thấy buổi luyện']));
    await userEvent.click(retry);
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

  it('review PR C lỗi 1: done xong nhưng tải lại buổi lỗi → không trả câu vào ô, "Thử lại" chỉ tải lại (không gửi lần hai)', async () => {
    const s = controlledStream();
    const answer = vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    render(<PracticeRoom />);
    await typeAndSend('Là kiểu thiết kế API');
    vi.mocked(practiceApi.get).mockRejectedValueOnce(new ApiError(0, ['Không kết nối được máy chủ.']));
    await s.done(doneOf());
    expect(await screen.findByText(/Không tải lại được buổi/)).toBeInTheDocument();
    expect(screen.getByLabelText('Câu trả lời của bạn')).toHaveValue('');
    vi.mocked(practiceApi.get).mockResolvedValue(afterAnswer);
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Cho ví dụ?')).toBeInTheDocument();
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it('review PR C lỗi 1: /opening xong nhưng tải lại lỗi → "Thử lại" tải lại, không tạo buổi mới', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    const s = controlledStream();
    vi.spyOn(practiceApi, 'opening').mockImplementation(s.impl);
    const create = vi.spyOn(practiceApi, 'create');
    render(<PracticeRoom />);
    await vi.waitFor(() => expect(practiceApi.opening).toHaveBeenCalledTimes(1));
    vi.mocked(practiceApi.get).mockRejectedValueOnce(new ApiError(0, ['Không kết nối được máy chủ.']));
    await s.done(doneOf({ kind: 'QUESTION', text: 'REST là gì?' }));
    expect(await screen.findByText(/Không tải lại được buổi/)).toBeInTheDocument();
    vi.mocked(practiceApi.get).mockResolvedValue(session());
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('REST là gì?')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('review PR C lỗi 2: /opening lỗi mạng, buổi còn (0 lượt) → "Thử lại" gọi lại /opening cùng buổi, không tạo buổi mới', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    const opening = vi
      .spyOn(practiceApi, 'opening')
      .mockRejectedValueOnce(new ApiError(0, ['Không kết nối được máy chủ.']))
      .mockResolvedValueOnce(doneOf({ kind: 'QUESTION', text: 'REST là gì?' }));
    const create = vi.spyOn(practiceApi, 'create');
    render(<PracticeRoom />);
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() => expect(opening).toHaveBeenCalledTimes(2));
    expect(create).not.toHaveBeenCalled();
  });

  it('review PR C lỗi 2: /opening 503 chạm trần (buổi không bị xóa) → "Thử lại" không tạo buổi mới', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    const opening = vi
      .spyOn(practiceApi, 'opening')
      .mockRejectedValue(new ApiError(503, ['Hệ thống tạm ngưng luyện tập vì đã dùng hết ngân sách AI tháng này.']));
    const create = vi.spyOn(practiceApi, 'create');
    render(<PracticeRoom />);
    expect(await screen.findByText(/hết ngân sách AI/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await vi.waitFor(() => expect(opening).toHaveBeenCalledTimes(2));
    expect(create).not.toHaveBeenCalled();
  });

  it('review PR C lỗi 4: /opening 409 rồi tải lại lỗi → báo lỗi có "Thử lại", không để trang trống', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    vi.spyOn(practiceApi, 'opening').mockRejectedValue(new ApiError(409, ['Đang có lượt hỏi khác']));
    render(<PracticeRoom />);
    await vi.waitFor(() => expect(practiceApi.opening).toHaveBeenCalledTimes(1));
    vi.mocked(practiceApi.get).mockRejectedValue(new ApiError(0, ['Không kết nối được máy chủ.']));
    await act(async () => vi.advanceTimersByTimeAsync(RETRY_DELAY_MS + 50));
    expect(await screen.findByText(/Không kết nối được máy chủ/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });

  it('review PR C lỗi 3: rời trang giữa stream → hủy stream; CLOSING về sau không kéo người dùng quay lại', async () => {
    const s = controlledStream();
    vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    const { unmount } = render(<PracticeRoom />);
    await typeAndSend('Trả lời');
    await s.delta('Cảm ơn ');
    unmount();
    expect(s.signal()?.aborted).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('review PR C lỗi 6: /opening xong thì xóa thiết lập (có JD) khỏi sessionStorage', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    sessionStorage.setItem(setupKey('s1'), JSON.stringify({ trackId: 't-be', level: 'fresher', language: 'vi', mainQuestionCount: 3, jdText: 'JD' }));
    const opening = vi.spyOn(practiceApi, 'opening').mockImplementation(async () => {
      vi.mocked(practiceApi.get).mockResolvedValue(session());
      return doneOf({ kind: 'QUESTION', text: 'REST là gì?' });
    });
    render(<PracticeRoom />);
    expect(await screen.findByText('REST là gì?')).toBeInTheDocument();
    expect(opening).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(setupKey('s1'))).toBeNull();
  });

  it('review PR C lỗi 7: "Kết thúc" giữa stream rồi /end lỗi → câu trả lời trở lại ô nhập', async () => {
    const s = controlledStream();
    vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    vi.spyOn(practiceApi, 'end').mockRejectedValue(new ApiError(503, ['Máy chủ đang bận.']));
    render(<PracticeRoom />);
    await typeAndSend('Trả lời dở');
    await userEvent.click(screen.getByRole('button', { name: 'Kết thúc buổi' }));
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc buổi luyện?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc và chấm điểm' }));
    expect(await screen.findByText('Máy chủ đang bận.')).toBeInTheDocument();
    expect(screen.getByLabelText('Câu trả lời của bạn')).toHaveValue('Trả lời dở');
  });

  it('R3: AI đang tắt → /opening 503 AI_DISABLED: hiện câu của server; trả lời 503 AI_DISABLED: giữ câu trong ô', async () => {
    const off = new ApiError(503, ['Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé.'], 'AI_DISABLED');
    vi.spyOn(practiceApi, 'answerStream').mockRejectedValue(off);
    render(<PracticeRoom />);
    await typeAndSend('Trả lời khi AI tắt');
    expect(await screen.findByText('Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé.')).toBeInTheDocument();
    expect(screen.getByLabelText('Câu trả lời của bạn')).toHaveValue('Trả lời khi AI tắt');
  });

  it('R3: AI đang tắt khi mở buổi 0 lượt → báo câu của server, không tạo buổi mới', async () => {
    vi.mocked(practiceApi.get).mockResolvedValue(session({ turns: [], currentQuestion: 0 }));
    vi.spyOn(practiceApi, 'opening').mockRejectedValue(
      new ApiError(503, ['Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé.'], 'AI_DISABLED'),
    );
    const create = vi.spyOn(practiceApi, 'create');
    render(<PracticeRoom />);
    expect(await screen.findByText(/Hệ thống đang tạm dừng luyện tập/)).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('review PR C lỗi 8: sau done, lúc đang tải lại buổi, câu trả lời và câu AI vẫn hiện (không nháy), không còn aria-busy', async () => {
    const s = controlledStream();
    vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    render(<PracticeRoom />);
    await typeAndSend('Là kiểu thiết kế API');
    await s.delta('Cho ví dụ?');
    let finishLoad: (v: ReturnType<typeof session>) => void = () => {};
    vi.mocked(practiceApi.get).mockImplementationOnce(() => new Promise((r) => (finishLoad = r)));
    await s.done(doneOf());
    expect(screen.getByText('Là kiểu thiết kế API')).toBeInTheDocument();
    expect(screen.getByText('Cho ví dụ?')).toBeInTheDocument();
    expect(screen.queryByTestId('ai-dang-viet')).toBeNull();
    await act(async () => finishLoad(afterAnswer));
    expect(screen.getAllByText('Cho ví dụ?')).toHaveLength(1);
    expect(screen.getAllByText('Là kiểu thiết kế API')).toHaveLength(1);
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

  it('FR-44: mất mạng → dải báo "Mất kết nối"; có mạng lại → dải báo ẩn', async () => {
    render(<PracticeRoom />);
    await screen.findByLabelText('Câu trả lời của bạn');
    expect(screen.queryByText(/Mất kết nối/)).toBeNull();
    act(() => setOnline(false));
    expect(screen.getByText(/Mất kết nối/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Chữ bạn đã gõ vẫn được giữ');
    act(() => setOnline(true));
    expect(screen.queryByText(/Mất kết nối/)).toBeNull();
  });

  it('FR-44: chữ đang gõ được giữ khi mở lại phòng (tải lại trang)', async () => {
    const { unmount } = render(<PracticeRoom />);
    await userEvent.type(await screen.findByLabelText('Câu trả lời của bạn'), 'Đang gõ dở');
    unmount();
    render(<PracticeRoom />);
    expect(await screen.findByLabelText('Câu trả lời của bạn')).toHaveValue('Đang gõ dở');
  });

  it('FR-44: gửi xong (done) thì xóa bản nháp; mở lại phòng ô trả lời trống', async () => {
    const s = controlledStream();
    vi.spyOn(practiceApi, 'answerStream').mockImplementation(s.impl);
    const { unmount } = render(<PracticeRoom />);
    await typeAndSend('Là kiểu thiết kế API');
    vi.mocked(practiceApi.get).mockResolvedValue(afterAnswer);
    await s.done(doneOf());
    expect(await screen.findByText('Cho ví dụ?')).toBeInTheDocument();
    unmount();
    render(<PracticeRoom />);
    expect(await screen.findByLabelText('Câu trả lời của bạn')).toHaveValue('');
  });
});
