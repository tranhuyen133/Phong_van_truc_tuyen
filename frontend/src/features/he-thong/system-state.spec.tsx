import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorView, NotFoundView } from './system-state';

// specs/trang-loi: màn 47 (khối 404) và trang lỗi chung.
describe('NotFoundView', () => {
  it('1. tiêu đề, mã 404, mô tả, link Về trang chủ tới /', () => {
    render(<NotFoundView />);
    expect(screen.getByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeInTheDocument();
    expect(screen.getByText('404')).toBeInTheDocument();
    expect(screen.getByText(/không tồn tại hoặc đã được di chuyển/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Về trang chủ/ })).toHaveAttribute('href', '/');
  });

  it('"404" nằm giữa biểu tượng và tiêu đề như màn 47', () => {
    render(<NotFoundView />);
    const code = screen.getByText('404');
    expect(code.nextElementSibling).toBe(screen.getByRole('heading', { level: 1 }));
    expect(code.previousElementSibling).toHaveTextContent('search_off');
  });
});

describe('ErrorView', () => {
  it('2. tiêu đề, nút Thử lại gọi retry, link Về trang chủ', async () => {
    const retry = vi.fn();
    render(<ErrorView error={new Error('x')} retry={retry} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Đã có lỗi xảy ra' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: /Về trang chủ/ })).toHaveAttribute('href', '/');
  });

  it('2. không hiện message gốc; có digest thì hiện mã lỗi', () => {
    const err = Object.assign(new Error('postgres://u:matkhau@db-bi-mat/app'), { digest: 'abc123' });
    render(<ErrorView error={err} retry={() => undefined} />);
    expect(screen.queryByText(/db-bi-mat/)).not.toBeInTheDocument();
    expect(screen.getByText('Mã lỗi: abc123')).toBeInTheDocument();
  });

  it('2. giá trị ném ra không phải Error (từ Client Component) vẫn hiện được, không có mã lỗi', () => {
    render(<ErrorView error="chuoi-loi-bi-mat" retry={() => undefined} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Đã có lỗi xảy ra' })).toBeInTheDocument();
    expect(screen.queryByText(/chuoi-loi-bi-mat/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Mã lỗi/)).not.toBeInTheDocument();
  });
});
