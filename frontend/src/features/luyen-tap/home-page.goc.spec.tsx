import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, practiceApi, progressApi, resumeApi, type ResumeReviewList } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { summary } from '../cv/fixtures';
import { activity, emptyProgress, progress } from '../tien-bo/fixtures';
import { me, summaries } from './fixtures';
import { HomePage } from './home-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/trang-chu' };
});

const quota = { limit: 5, usedToday: 0, remaining: 5 };
const item = { kind: 'VAGUE', quote: 'q', problem: 'p', suggestion: 's' };
const reviews = (n: number) =>
  ({ items: n < 0 ? [] : [{ id: 'r', jdText: null, createdAt: 'x', summary: '', items: Array(n).fill(item) }], quota }) as unknown as ResumeReviewList;

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'list').mockResolvedValue(summaries);
  vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 1, remaining: 2 });
  vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
  vi.spyOn(progressApi, 'activity').mockResolvedValue(activity());
  vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
  vi.spyOn(resumeApi, 'reviews').mockResolvedValue(reviews(-1));
});

describe('Trang chủ (spec goc-luyen-tap)', () => {
  it('biểu đồ vẽ từng tiêu chí, có chú thích điểm và chuỗi ngày', async () => {
    render(<HomePage />);
    const card = await screen.findByRole('region', { name: /Tiến bộ 3 buổi gần nhất/ });
    expect(card.querySelectorAll('[data-series]')).toHaveLength(4);
    expect(within(card).getByRole('list', { name: 'Chú thích tiêu chí' })).toHaveTextContent('Giải quyết vấn đề');
    expect(await within(card).findByText('2 ngày liên tục')).toBeInTheDocument();
  });

  it('chuỗi bằng 0: không hiện nhãn', async () => {
    vi.spyOn(progressApi, 'activity').mockResolvedValue({ ...activity(), currentStreak: 0 });
    render(<HomePage />);
    await screen.findByRole('region', { name: /Tiến bộ 3 buổi/ });
    expect(screen.queryByText(/ngày liên tục/)).toBeNull();
  });

  it('thẻ CV: CV đã lưu mới nhất, số góp ý lần gần nhất, link xem góp ý; không có điểm CV', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([
      summary({ id: 'cu', title: 'CV cũ', updatedAt: '2026-12-01T00:00:00Z' }),
      summary({ id: 'moi', title: 'CV Backend', updatedAt: '2026-12-10T00:00:00Z' }),
      summary({ id: 'nhap', title: 'CV nháp', confirmedAt: null, updatedAt: '2026-12-11T00:00:00Z' }),
    ]);
    const get = vi.spyOn(resumeApi, 'reviews').mockResolvedValue(reviews(3));
    render(<HomePage />);
    const card = await screen.findByRole('region', { name: 'CV của tôi' });
    expect(card).toHaveTextContent('CV Backend');
    expect(card).toHaveTextContent('3 góp ý');
    expect(get).toHaveBeenCalledWith('tok', 'moi');
    expect(within(card).getByRole('link', { name: 'Xem góp ý' })).toHaveAttribute('href', '/cv/moi/gop-y');
    expect(card).not.toHaveTextContent('/100');
  });

  it('thẻ CV: chưa góp ý thì mời nhờ AI góp ý; chưa có CV đã lưu thì mời tải CV', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary({ id: 'a', title: 'CV A' })]);
    const { unmount } = render(<HomePage />);
    expect(await screen.findByRole('link', { name: 'Nhờ AI góp ý' })).toHaveAttribute('href', '/cv/a/gop-y');
    unmount();
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary({ confirmedAt: null })]);
    render(<HomePage />);
    expect(await screen.findByRole('link', { name: 'Tải CV lên' })).toHaveAttribute('href', '/cv');
  });

  it('thẻ gợi ý: tiêu chí thấp nhất, việc cần làm, nút mở thiết lập đúng vị trí; dưới 2 buổi thì ẩn', async () => {
    const { unmount } = render(<HomePage />);
    const card = await screen.findByRole('region', { name: 'Gợi ý cho bạn' });
    expect(card).toHaveTextContent('Kiến thức nền tảng');
    expect(card).toHaveTextContent('Kể dự án kèm số liệu');
    expect(within(card).getByRole('link')).toHaveAttribute('href', '/luyen-tap/thiet-lap?viTri=t-be');
    unmount();
    const one = progress();
    one.points = one.points.slice(-1);
    vi.spyOn(progressApi, 'get').mockResolvedValue(one);
    render(<HomePage />);
    await screen.findByRole('region', { name: /Tiến bộ 1 buổi/ });
    expect(screen.queryByRole('region', { name: 'Gợi ý cho bạn' })).toBeNull();
  });

  it('thẻ phụ lỗi thì chỉ ẩn thẻ đó, trang vẫn dùng được, không báo lỗi', async () => {
    vi.spyOn(resumeApi, 'list').mockRejectedValue(new ApiError(500, ['Lỗi']));
    vi.spyOn(progressApi, 'activity').mockRejectedValue(new ApiError(500, ['Lỗi']));
    vi.spyOn(progressApi, 'get').mockResolvedValue(emptyProgress);
    render(<HomePage />);
    expect(await screen.findByText(/Còn 2\/3/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'CV của tôi' })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('Mục tiêu tuần này')).toBeNull();
  });
});
