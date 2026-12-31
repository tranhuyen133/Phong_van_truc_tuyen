import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, practiceApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, setParams } from '@/test/mocks';
import { feedback, me } from './fixtures';
import { FeedbackView } from './feedback-view';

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
});

describe('FeedbackView (/luyen-tap/[id]/nhan-xet)', () => {
  it('hiện điểm trung bình, từng tiêu chí với nhãn 1–4, lý do, trích dẫn, 3 việc cần cải thiện', async () => {
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue(feedback);
    render(<FeedbackView />);
    expect(await screen.findByText('2,5')).toBeInTheDocument();
    const items = screen.getAllByRole('article');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Giao tiếp');
    expect(items[0]).toHaveTextContent('3/4');
    expect(items[0]).toHaveTextContent('Đạt');
    expect(items[0]).toHaveTextContent('Trả lời đúng trọng tâm.');
    expect(items[0]).toHaveTextContent('Là kiểu thiết kế API.');
    expect(items[1]).toHaveTextContent('Cần cải thiện');
    const list = screen.getByRole('list', { name: 'Việc cần cải thiện' });
    expect(list.querySelectorAll('li')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /Luyện buổi mới/ })).toHaveAttribute('href', '/luyen-tap/thiet-lap');
  });

  it('điện thoại (màn 51): nhãn "Hoàn thành", mỗi tiêu chí một thanh dài theo điểm', async () => {
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue(feedback);
    render(<FeedbackView />);
    expect(await screen.findByText('Hoàn thành')).toBeInTheDocument();
    const bars = within(screen.getByRole('list', { name: 'Điểm từng tiêu chí' })).getAllByRole('listitem');
    expect(bars.map((b) => b.textContent)).toEqual(feedback.ratings.map((r) => `${r.name}${r.score}/4`));
    expect(bars.map((b) => b.querySelector<HTMLElement>('[data-bar]')?.style.width)).toEqual(feedback.ratings.map((r) => `${(r.score / 4) * 100}%`));
  });

  it('chưa chấm (409): báo và dẫn về phòng luyện', async () => {
    vi.spyOn(practiceApi, 'feedback').mockRejectedValue(new ApiError(409, ['Buổi luyện chưa được chấm']));
    render(<FeedbackView />);
    expect(await screen.findByText('Buổi luyện chưa được chấm')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Quay lại buổi luyện/ })).toHaveAttribute('href', '/luyen-tap/s1');
  });
});

describe('FeedbackView: vòng code', () => {
  it('có khối "Bài nộp": code chỉ đọc, x/y test đạt, test ẩn chỉ trạng thái', async () => {
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue({
      ...feedback,
      mode: 'CODE',
      submission: {
        language: 'python',
        code: 'print(sum(map(int, input().split())))',
        passed: 2,
        total: 3,
        results: [
          { hidden: false, input: '1 2', expectedOutput: '3', stdout: '3', stderr: '', status: 'PASSED', timeMs: 40, truncated: false },
          { hidden: true, status: 'PASSED', timeMs: 40 },
          { hidden: true, status: 'WRONG_ANSWER', timeMs: 41 },
        ],
      },
    });
    render(<FeedbackView />);
    const block = await screen.findByRole('region', { name: 'Bài nộp' });
    expect(block).toHaveTextContent('print(sum(map(int, input().split())))');
    expect(block).toHaveTextContent('Python');
    expect(block).toHaveTextContent('2/3 test đạt');
    expect(block).toHaveTextContent('Test ẩn 2');
    expect(block).toHaveTextContent('Sai');
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('buổi hỏi đáp: không có khối Bài nộp', async () => {
    vi.spyOn(practiceApi, 'feedback').mockResolvedValue(feedback);
    render(<FeedbackView />);
    await screen.findByText('2,5');
    expect(screen.queryByRole('region', { name: 'Bài nộp' })).toBeNull();
  });
});
