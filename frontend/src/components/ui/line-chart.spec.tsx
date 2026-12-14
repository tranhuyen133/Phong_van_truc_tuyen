import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { LineChart } from './line-chart';

const series = [
  { key: 'ps', name: 'Giải quyết vấn đề', tone: 'primary' as const, values: [2, 3, 4] },
  { key: 'fu', name: 'Kiến thức nền', tone: 'success' as const, values: [2, null, 1] },
];
const labels = ['01/12', '03/12', '07/12'];

describe('LineChart', () => {
  it('là một hình có nhãn, mỗi chuỗi một đường', () => {
    const { container } = render(<LineChart title="Điểm theo tiêu chí" labels={labels} series={series} />);
    expect(screen.getByRole('img', { name: 'Điểm theo tiêu chí' })).toBeInTheDocument();
    expect(container.querySelectorAll('[data-series]')).toHaveLength(2);
  });

  it('kèm bảng số liệu cho trình đọc màn hình: hàng = buổi, cột = tiêu chí, thiếu điểm ghi "—"', () => {
    render(<LineChart title="Điểm theo tiêu chí" labels={labels} series={series} />);
    const table = screen.getByRole('table', { name: 'Điểm theo tiêu chí' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(4); // tiêu đề + 3 buổi
    expect(within(rows[0]).getByRole('columnheader', { name: 'Giải quyết vấn đề' })).toBeInTheDocument();
    expect(within(rows[2]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['03/12', '3', '—']);
  });

  it('đường bị ngắt ở điểm thiếu (không vẽ 0): chuỗi có null tách thành 2 đoạn', () => {
    const { container } = render(<LineChart title="t" labels={labels} series={series} />);
    const fu = container.querySelector('[data-series="fu"]')!;
    expect(fu.querySelectorAll('path')).toHaveLength(2);
    expect(fu.querySelectorAll('circle')).toHaveLength(2);
  });

  it('rê/chạm vào điểm hiện ngày, tiêu chí, điểm', async () => {
    render(<LineChart title="t" labels={labels} series={series} />);
    await userEvent.hover(screen.getByTestId('diem-ps-2'));
    expect(screen.getByRole('tooltip')).toHaveTextContent('07/12 · Giải quyết vấn đề: 4');
  });
});
