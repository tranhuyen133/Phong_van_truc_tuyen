import { render, screen } from '@testing-library/react';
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

  it('chưa chấm (409): báo và dẫn về phòng luyện', async () => {
    vi.spyOn(practiceApi, 'feedback').mockRejectedValue(new ApiError(409, ['Buổi luyện chưa được chấm']));
    render(<FeedbackView />);
    expect(await screen.findByText('Buổi luyện chưa được chấm')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Quay lại buổi luyện/ })).toHaveAttribute('href', '/luyen-tap/s1');
  });
});
