import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Heatmap } from './heatmap';

function days(n: number) {
  const out: { date: string; count: number }[] = [];
  const end = Date.parse('2026-12-12T00:00:00Z');
  for (let i = n - 1; i >= 0; i--) {
    out.push({ date: new Date(end - i * 86_400_000).toISOString().slice(0, 10), count: 0 });
  }
  return out;
}

describe('Heatmap', () => {
  it('mỗi ngày một ô có nhãn; ngày có buổi ghi số buổi', () => {
    const d = days(140);
    d[139].count = 2;
    d[138].count = 1;
    render(<Heatmap label="Các ngày đã luyện" days={d} />);
    const grid = screen.getByRole('img', { name: 'Các ngày đã luyện' });
    expect(grid.querySelectorAll('[data-day]')).toHaveLength(140);
    expect(screen.getByTitle('12/12: 2 buổi')).toBeInTheDocument();
    expect(screen.getByTitle('11/12: 1 buổi')).toBeInTheDocument();
    expect(screen.getByTitle('10/12: chưa luyện')).toBeInTheDocument();
  });

  it('mức màu theo số buổi: 0, 1, 2, 3+', () => {
    const d = days(4).map((x, i) => ({ ...x, count: [0, 1, 2, 5][i] }));
    render(<Heatmap label="h" days={d} />);
    const levels = d.map((x) => {
      const [, m, dd] = x.date.split('-');
      return screen.getByTitle(new RegExp(`^${dd}/${m}`)).getAttribute('data-level');
    });
    expect(levels).toEqual(['0', '1', '2', '3']);
  });
});
