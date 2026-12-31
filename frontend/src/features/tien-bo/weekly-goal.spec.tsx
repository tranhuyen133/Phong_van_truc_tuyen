import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { progressApi } from '@/lib/api';
import { activity } from './fixtures';
import { WeeklyGoal, weekCount } from './weekly-goal';

const day = (date: string, count: number) => ({ date, count });

describe('Mục tiêu tuần', () => {
  it('đếm từ thứ Hai tới hôm nay (ngày cuối danh sách, giờ Việt Nam do backend tính)', () => {
    // 2026-12-13 là Chủ nhật, 2026-12-14 là thứ Hai.
    const days = [day('2026-12-06', 9), day('2026-12-07', 1), day('2026-12-08', 0), day('2026-12-09', 2), day('2026-12-10', 0), day('2026-12-11', 0), day('2026-12-12', 0), day('2026-12-13', 1)];
    expect(weekCount(days)).toBe(4);
    expect(weekCount([...days, day('2026-12-14', 0)])).toBe(0);
    expect(weekCount([...days, day('2026-12-14', 2)])).toBe(2);
    expect(weekCount([])).toBe(0);
  });

  it('hiện x/4 và thanh tiến độ; vượt mục tiêu thì ghi số thật, thanh đầy', async () => {
    const a = activity();
    a.days = [day('2026-12-07', 3)];
    vi.spyOn(progressApi, 'activity').mockResolvedValueOnce(a);
    const { unmount } = render(<WeeklyGoal token="t" />);
    expect(await screen.findByText('3/4 buổi luyện đã xong')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Mục tiêu tuần này' })).toHaveAttribute('aria-valuenow', '3');
    unmount();
    vi.spyOn(progressApi, 'activity').mockResolvedValueOnce({ ...a, days: [day('2026-12-07', 6)] });
    render(<WeeklyGoal token="t" />);
    expect(await screen.findByText('6/4 buổi luyện đã xong')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Mục tiêu tuần này' })).toHaveAttribute('aria-valuenow', '4');
  });
});
