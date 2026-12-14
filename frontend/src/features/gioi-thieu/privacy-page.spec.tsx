import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PrivacyPage } from './privacy-page';

describe('PrivacyPage (/chinh-sach-du-lieu)', () => {
  it('tiêu đề và ngày cập nhật', () => {
    render(<PrivacyPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Chính sách dữ liệu cá nhân' })).toBeInTheDocument();
    expect(screen.getByText(/Cập nhật lần cuối: \d{2}\/\d{2}\/\d{4}/)).toBeInTheDocument();
  });

  it('nêu đủ: thu gì, để làm gì, bên xử lý, lưu bao lâu, cách xóa, độ tuổi, liên hệ', () => {
    render(<PrivacyPage />);
    for (const name of [/thu thập/i, /Mục đích/, /Bên xử lý/, /Thời gian lưu/, /Quyền của bạn/, /Liên hệ/]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
    const text = document.body.textContent ?? '';
    expect(text).toMatch(/Anthropic/);
    expect(text).toMatch(/180 ngày/);
    expect(text).toMatch(/12 tháng/);
    expect(text).toMatch(/16 tuổi/);
    expect(text).toMatch(/không lưu ghi âm/i);
    expect(text).toMatch(/Xóa toàn bộ dữ liệu/);
    expect(text).toMatch(/Nghị định 13/);
  });

  it('có đường về trang giới thiệu', () => {
    render(<PrivacyPage />);
    expect(screen.getAllByRole('link', { name: /Luyện phỏng vấn với AI/ })[0]).toHaveAttribute('href', '/');
  });
});
