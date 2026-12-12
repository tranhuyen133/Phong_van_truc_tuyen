import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, practiceApi, progressApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { emptyProgress, progress } from '../tien-bo/fixtures';
import { me, summaries } from './fixtures';
import { HomePage } from './home-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'list').mockResolvedValue(summaries);
  vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 1, remaining: 2 });
  vi.spyOn(progressApi, 'get').mockResolvedValue(emptyProgress);
});

describe('HomePage (/trang-chu)', () => {
  it('chào theo tên, nút bắt đầu, số buổi còn lại, buổi gần đây', async () => {
    render(<HomePage />);
    expect(await screen.findByRole('heading', { name: /Chào Lan/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bắt đầu buổi luyện mới/ })).toHaveAttribute('href', '/luyen-tap/thiet-lap');
    expect(await screen.findByText(/2\/3/)).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /Xem tất cả/ })).toHaveAttribute('href', '/luyen-tap');
  });

  it('có buổi đã chấm: thẻ Tiến bộ với điểm gần nhất và link xem tiến bộ', async () => {
    vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<HomePage />);
    const card = await screen.findByRole('region', { name: /Tiến bộ/ });
    expect(card).toHaveTextContent('2,5');
    expect(screen.getByRole('link', { name: /Xem tiến bộ/ })).toHaveAttribute('href', '/tien-bo');
    expect(progressApi.get).toHaveBeenCalledWith('tok', { limit: 8 });
  });

  it('chưa có buổi chấm: không hiện thẻ Tiến bộ', async () => {
    render(<HomePage />);
    await screen.findByRole('heading', { name: /Chào Lan/ });
    await screen.findByText(/2\/3/);
    expect(screen.queryByRole('region', { name: /Tiến bộ/ })).not.toBeInTheDocument();
  });
});
