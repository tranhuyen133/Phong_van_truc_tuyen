import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Logo } from './logo';

describe('Logo', () => {
  it('hiện tên sản phẩm mới, link về trang giới thiệu', () => {
    render(<Logo />);
    expect(screen.getByRole('link', { name: 'Luyện phỏng vấn với AI' })).toHaveAttribute('href', '/');
  });

  it('bản thu gọn: tên chỉ dành cho trình đọc màn hình', () => {
    render(<Logo compact href="/trang-chu" />);
    expect(screen.getByRole('link', { name: 'Luyện phỏng vấn với AI' })).toHaveAttribute('href', '/trang-chu');
  });
});
