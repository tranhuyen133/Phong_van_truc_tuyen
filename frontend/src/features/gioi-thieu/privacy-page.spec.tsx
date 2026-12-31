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

  it('nêu cách xử lý CV: ẩn liên hệ, không lưu file gốc, đồng ý riêng, cách xóa', () => {
    render(<PrivacyPage />);
    const thu = screen.getByRole('region', { name: /thu thập/i });
    expect(thu).toHaveTextContent(/CV/);
    expect(thu).toHaveTextContent(/không lưu file gốc/i);
    expect(thu).toHaveTextContent(/email và số điện thoại.*ẩn/i);
    expect(thu).toHaveTextContent(/thư xin việc.*không.*lưu/i);
    // Spec cv-day-du: liên hệ được lưu riêng, JD đã lưu cũng là dữ liệu của người dùng.
    expect(thu).toHaveTextContent(/lưu riêng ở thẻ liên hệ/);
    expect(thu).toHaveTextContent(/mô tả công việc bạn lưu lại/i);
    expect(screen.getByRole('region', { name: /Thời gian lưu/ })).toHaveTextContent(/Mô tả công việc đã lưu.*180 ngày/);
    const ben = screen.getByRole('region', { name: /Bên xử lý/ });
    expect(ben).toHaveTextContent(/thẻ liên hệ không được gửi/);
    expect(ben).toHaveTextContent(/nội dung CV/);
    expect(ben).toHaveTextContent(/họ tên/i);
    expect(ben).toHaveTextContent(/đồng ý riêng/i);
    expect(screen.getByRole('region', { name: /Thời gian lưu/ })).toHaveTextContent(/CV.*180 ngày/);
    expect(screen.getByRole('region', { name: /Quyền của bạn/ })).toHaveTextContent(/Xóa từng CV/);
  });

  it('nêu cách xử lý thanh toán: payOS, đơn giữ 10 năm không còn liên kết', () => {
    render(<PrivacyPage />);
    expect(screen.getByRole('region', { name: /Bên xử lý/ })).toHaveTextContent(/payOS/);
    expect(screen.getByRole('region', { name: /Thời gian lưu/ })).toHaveTextContent(/10 năm/);
  });

  it('ứng viên được mời phỏng vấn: lưu gì, để làm gì, bao lâu, ai thấy, cách yêu cầu xóa', () => {
    render(<PrivacyPage />);
    const muc = screen.getByRole('region', { name: /được mời phỏng vấn/ });
    expect(muc).toHaveTextContent(/họ tên, email/);
    expect(muc).toHaveTextContent(/30, 90 hoặc 180 ngày/);
    expect(muc).toHaveTextContent(/không gửi.*AI/i);
    expect(muc).toHaveTextContent(/trả lời email mời/i);
  });

  it('có đường về trang giới thiệu', () => {
    render(<PrivacyPage />);
    expect(screen.getAllByRole('link', { name: /Luyện phỏng vấn với AI/ })[0]).toHaveAttribute('href', '/');
  });
});
