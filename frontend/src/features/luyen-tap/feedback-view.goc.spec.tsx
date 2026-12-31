import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, billingApi, practiceApi, type Feedback } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setParams } from '@/test/mocks';
import { feedback, me, session } from './fixtures';
import { FeedbackView } from './feedback-view';
import { shareText } from './share';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

const code: Feedback = {
  ...feedback,
  mode: 'CODE',
  problemTitle: 'Tổng hai số',
  submission: { language: 'python', code: 'print("bài của tôi")', passed: 1, total: 1, results: [{ hidden: true, status: 'PASSED', timeMs: 4 }] },
  referenceSolution: { language: 'python', code: 'print("lời giải mẫu")' },
};

beforeEach(() => {
  resetNavigation();
  setParams({ id: 's1' });
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'feedback').mockResolvedValue(feedback);
});

describe('Nhận xét (spec goc-luyen-tap)', () => {
  it('đầu trang có thời lượng; biểu đồ mạng nhện chỉ vẽ khi có từ 3 tiêu chí', async () => {
    const { unmount } = render(<FeedbackView />);
    expect(await screen.findByText(/Thời lượng 26:14/)).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Điểm theo tiêu chí' })).toBeNull();
    unmount();
    const r = feedback.ratings[0];
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue({
      ...feedback,
      ratings: [r, { ...r, criterionKey: 'b', name: 'Kiến thức nền', score: 2 }, { ...r, criterionKey: 'c', name: 'Độ sâu', score: 4 }],
    });
    render(<FeedbackView />);
    expect(await screen.findByRole('img', { name: 'Điểm theo tiêu chí' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Điểm theo tiêu chí' })).toHaveTextContent('Độ sâu4/4');
  });

  it('mốc giờ của tiêu chí đưa tới đúng lượt trong hội thoại; tiêu chí không khớp lượt nào thì không có mốc', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<FeedbackView />);
    const [a, b] = await screen.findAllByRole('article');
    expect(within(b).queryByRole('button')).toBeNull();
    await userEvent.click(within(a).getByRole('button', { name: 'Xem đoạn hội thoại lúc 04:15' }));
    const talk = screen.getByRole('region', { name: 'Xem lại hội thoại' });
    const turns = within(talk).getAllByRole('listitem');
    expect(turns).toHaveLength(2);
    expect(turns[0]).toHaveTextContent('00:04');
    expect(turns[0]).toHaveTextContent('Người phỏng vấn AI');
    expect(turns[1]).toHaveTextContent('04:15');
    expect(turns[1]).toHaveTextContent('Trần Lan (Bạn)');
    expect(turns[1]).toHaveFocus();
    expect(scroll).toHaveBeenCalled();
  });

  it('buổi code: bài của bạn cạnh lời giải tham khảo; không có lời giải thì chỉ hiện bài nộp', async () => {
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue(code);
    const { unmount } = render(<FeedbackView />);
    const block = await screen.findByRole('region', { name: 'Bài nộp' });
    expect(within(block).getByRole('heading', { name: 'So sánh code' })).toBeInTheDocument();
    expect(block).toHaveTextContent('bài của tôi');
    expect(within(block).getByRole('figure', { name: 'Lời giải tham khảo' })).toHaveTextContent('lời giải mẫu');
    expect(screen.getByText(/Đề bài: Tổng hai số/)).toBeInTheDocument();
    unmount();
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue({ ...code, referenceSolution: null });
    render(<FeedbackView />);
    const alone = await screen.findByRole('region', { name: 'Bài nộp' });
    expect(within(alone).queryByRole('figure', { name: 'Lời giải tham khảo' })).toBeNull();
    expect(within(alone).getByRole('heading', { name: 'Bài nộp' })).toBeInTheDocument();
  });

  it('luyện lại: hỏi trước, nói rõ tốn một lượt; đồng ý thì tạo buổi và vào phòng', async () => {
    const retry = vi.spyOn(practiceApi, 'retry').mockResolvedValue(session({ id: 'moi' }));
    render(<FeedbackView />);
    await userEvent.click(await screen.findByRole('button', { name: 'Luyện lại buổi này' }));
    const dialog = screen.getByRole('dialog', { name: 'Luyện lại buổi này?' });
    expect(dialog).toHaveTextContent('một lượt');
    expect(retry).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Luyện lại' }));
    expect(retry).toHaveBeenCalledWith('tok', 's1');
    expect(router.push).toHaveBeenCalledWith('/luyen-tap/moi');
  });

  it('luyện lại lỗi: 422 hiện câu của server; 429 mở hộp hết lượt', async () => {
    const retry = vi.spyOn(practiceApi, 'retry').mockRejectedValueOnce(new ApiError(422, ['Đề của buổi này không còn dùng nữa.']));
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue(code);
    vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 3, remaining: 0 });
    vi.spyOn(billingApi, 'me').mockResolvedValue({ plan: 'FREE', proUntil: null, orders: [] });
    render(<FeedbackView />);
    await userEvent.click(await screen.findByRole('button', { name: 'Luyện lại câu này' }));
    await userEvent.click(screen.getByRole('button', { name: 'Luyện lại' }));
    expect(await screen.findByText('Đề của buổi này không còn dùng nữa.')).toBeInTheDocument();

    retry.mockRejectedValueOnce(new ApiError(429, ['Hết lượt']));
    await userEvent.click(screen.getByRole('button', { name: 'Luyện lại câu này' }));
    await userEvent.click(screen.getByRole('button', { name: 'Luyện lại' }));
    expect(await screen.findByRole('dialog', { name: 'Bạn đã dùng hết 3 buổi hôm nay' })).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('chia sẻ: chép đoạn chữ và báo đã chép; không chép được thì báo lỗi', async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('chặn'));
    render(<FeedbackView />);
    await user.click(await screen.findByRole('button', { name: 'Chia sẻ kết quả' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Đã chép'));
    expect(write).toHaveBeenCalledWith(shareText(feedback));
    await user.click(screen.getByRole('button', { name: 'Chia sẻ kết quả' }));
    expect(await screen.findByText(/Không chép được/)).toBeInTheDocument();
  });

  it('đoạn chia sẻ chỉ có vị trí và điểm, không có câu trả lời, nhận xét, code hay lời giải', () => {
    const text = shareText(code);
    expect(text).toContain('Lập trình viên Backend');
    expect(text).toContain('2,5/4');
    expect(text).toContain('Giao tiếp: 3/4');
    for (const secret of ['Là kiểu thiết kế API', 'Trả lời đúng trọng tâm', 'bài của tôi', 'lời giải mẫu', 'Nêu ví dụ cụ thể']) {
      expect(text).not.toContain(secret);
    }
  });
});
