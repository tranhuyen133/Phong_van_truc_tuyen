import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, practiceApi, type SessionDetail } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setParams } from '@/test/mocks';
import { me, session } from './fixtures';
import { PracticeRoom } from './practice-room';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

beforeEach(() => {
  resetNavigation();
  setParams({ id: 's1' });
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'get').mockResolvedValue(session());
});

const afterAnswer = session({
  currentQuestion: 1,
  turns: [
    ...session().turns,
    { seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Là kiểu thiết kế API', createdAt: 'x' },
    { seq: 3, speaker: 'AI', kind: 'FOLLOW_UP', questionIndex: 1, text: 'Cho ví dụ?', createdAt: 'x' },
  ],
});

describe('PracticeRoom (/luyen-tap/[id])', () => {
  it('hiện câu hỏi của AI và tiến độ Câu 1/3', async () => {
    render(<PracticeRoom />);
    expect(await screen.findByText('REST là gì?')).toBeInTheDocument();
    expect(screen.getByText('Câu 1/3')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  });

  it('gửi câu trả lời: hiện "AI đang suy nghĩ" khi chờ, rồi hiện lượt mới', async () => {
    let resolve: (v: SessionDetail) => void = () => {};
    const answer = vi.spyOn(practiceApi, 'answer').mockImplementation(
      () => new Promise<SessionDetail>((r) => (resolve = r)),
    );
    render(<PracticeRoom />);
    await userEvent.type(await screen.findByLabelText('Câu trả lời của bạn'), 'Là kiểu thiết kế API');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));

    expect(answer).toHaveBeenCalledWith('tok', 's1', 'Là kiểu thiết kế API');
    expect(screen.getByText('Là kiểu thiết kế API')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('AI đang suy nghĩ');
    expect(screen.getByLabelText('Câu trả lời của bạn')).toHaveValue('');

    await act(async () => resolve(afterAnswer));
    expect(await screen.findByText('Cho ví dụ?')).toBeInTheDocument();
    expect(screen.queryByText('AI đang suy nghĩ')).toBeNull();
  });

  it('không gửi câu trả lời rỗng', async () => {
    const answer = vi.spyOn(practiceApi, 'answer');
    render(<PracticeRoom />);
    await screen.findByText('REST là gì?');
    expect(screen.getByRole('button', { name: 'Gửi' })).toBeDisabled();
    expect(answer).not.toHaveBeenCalled();
  });

  it('AI lỗi (502): báo lỗi, giữ nguyên câu trả lời để thử lại', async () => {
    const answer = vi
      .spyOn(practiceApi, 'answer')
      .mockRejectedValueOnce(new ApiError(502, ['AI đang bận hoặc phản hồi quá lâu. Bạn thử lại nhé.']))
      .mockResolvedValueOnce(afterAnswer);
    render(<PracticeRoom />);
    await userEvent.type(await screen.findByLabelText('Câu trả lời của bạn'), 'Là kiểu thiết kế API');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));

    expect(await screen.findByText(/AI đang bận/)).toBeInTheDocument();
    expect(screen.getByLabelText('Câu trả lời của bạn')).toHaveValue('Là kiểu thiết kế API');
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(answer).toHaveBeenCalledTimes(2);
    expect(await screen.findByText('Cho ví dụ?')).toBeInTheDocument();
  });

  it('buổi xong (COMPLETED) sau câu trả lời: chuyển sang trang nhận xét', async () => {
    vi.spyOn(practiceApi, 'answer').mockResolvedValue(session({ status: 'COMPLETED' }));
    render(<PracticeRoom />);
    await userEvent.type(await screen.findByLabelText('Câu trả lời của bạn'), 'Xong');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi' }));
    expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet');
  });

  it('kết thúc sớm: hỏi xác nhận, chấm điểm rồi chuyển sang nhận xét', async () => {
    const end = vi.spyOn(practiceApi, 'end').mockResolvedValue(session({ status: 'COMPLETED' }));
    render(<PracticeRoom />);
    await userEvent.click(await screen.findByRole('button', { name: 'Kết thúc buổi' }));
    const dialog = screen.getByRole('dialog', { name: 'Kết thúc buổi luyện?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Kết thúc và chấm điểm' }));
    expect(end).toHaveBeenCalledWith('tok', 's1');
    expect(router.replace).toHaveBeenCalledWith('/luyen-tap/s1/nhan-xet');
  });

  it('buổi đã bỏ dở: báo, không cho trả lời', async () => {
    vi.spyOn(practiceApi, 'get').mockResolvedValue(session({ status: 'ABANDONED' }));
    render(<PracticeRoom />);
    expect(await screen.findByText(/Buổi luyện này đã dừng/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Câu trả lời của bạn')).toBeNull();
  });

  it('không tìm thấy buổi (404): báo và có đường về danh sách', async () => {
    vi.spyOn(practiceApi, 'get').mockRejectedValue(new ApiError(404, ['Không tìm thấy buổi luyện']));
    render(<PracticeRoom />);
    expect(await screen.findByText('Không tìm thấy buổi luyện')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Về danh sách buổi/ })).toHaveAttribute('href', '/luyen-tap');
  });
});
