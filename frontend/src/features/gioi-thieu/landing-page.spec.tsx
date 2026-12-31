import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveToken } from '@/lib/session';
import { LandingPage } from './landing-page';

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
});

describe('LandingPage (/)', () => {
  it('đúng một h1, các mục là h2', () => {
    render(<LandingPage />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const name of [/Luyện tập cùng AI/, /Cách hoạt động/, /Bảng giá/, /Dữ liệu của bạn/, /Câu hỏi thường gặp/]) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument();
    }
  });

  it('liên kết bỏ qua tới nội dung chính', () => {
    render(<LandingPage />);
    expect(screen.getByRole('link', { name: 'Bỏ qua tới nội dung' })).toHaveAttribute('href', '#noi-dung');
    expect(document.getElementById('noi-dung')).not.toBeNull();
  });

  it('mọi nút "Bắt đầu miễn phí" → /dang-ky; "Đăng nhập" → /dang-nhap', () => {
    render(<LandingPage />);
    const start = screen.getAllByRole('link', { name: /Bắt đầu miễn phí/ });
    expect(start.length).toBeGreaterThanOrEqual(2);
    start.forEach((l) => expect(l).toHaveAttribute('href', '/dang-ky'));
    screen.getAllByRole('link', { name: 'Đăng nhập' }).forEach((l) => expect(l).toHaveAttribute('href', '/dang-nhap'));
  });

  it('thanh trên có liên kết cuộn tới các mục', () => {
    render(<LandingPage />);
    const nav = screen.getByRole('navigation', { name: 'Chính' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => [l.textContent, l.getAttribute('href')])).toEqual([
      ['Tính năng', '#tinh-nang'],
      ['Cách hoạt động', '#cach-hoat-dong'],
      ['Bảng giá', '#bang-gia'],
      ['Câu hỏi thường gặp', '#hoi-dap'],
    ]);
    for (const l of links) expect(document.getElementById(l.getAttribute('href')!.slice(1))).not.toBeNull();
  });

  it('đã đăng nhập: thanh trên có "Vào trang chủ" thay cho "Đăng nhập"', async () => {
    saveToken('tok');
    render(<LandingPage />);
    const header = screen.getByRole('banner');
    expect(await within(header).findByRole('link', { name: 'Vào trang chủ' })).toHaveAttribute('href', '/trang-chu');
    expect(within(header).queryByRole('link', { name: 'Đăng nhập' })).not.toBeInTheDocument();
  });

  it('hỏi đáp mở/đóng được, có câu về giọng nói "sắp có"', async () => {
    render(<LandingPage />);
    const faq = screen.getByRole('region', { name: 'Câu hỏi thường gặp' });
    const q = within(faq).getByText(/giọng nói/, { selector: 'summary' });
    const details = q.closest('details')!;
    expect(details.open).toBe(false);
    await userEvent.click(q);
    expect(details.open).toBe(true);
    expect(details).toHaveTextContent(/sắp có/);
  });

  it('nói đúng sản phẩm: 3 buổi mỗi ngày, thang 1–4, Backend/Frontend, từ 16 tuổi, 180 ngày', () => {
    render(<LandingPage />);
    const text = document.body.textContent ?? '';
    expect(text).toMatch(/3 buổi/);
    expect(text).toMatch(/1–4/);
    expect(text).toMatch(/Backend/);
    expect(text).toMatch(/Frontend/);
    expect(text).toMatch(/16 tuổi/);
    expect(text).toMatch(/180 ngày/);
  });

  it('không còn nội dung hướng doanh nghiệp hay số liệu sai của bản thiết kế', () => {
    render(<LandingPage />);
    const text = document.body.textContent ?? '';
    for (const bad of [/nhà tuyển dụng/i, /\/100/, /Google/, /GitHub/, /12\+/, /24\/7/, /scorecard/i, /gọi video/i, /doanh nghiệp/i, /điểm CV/i, /xuất (PDF|DOCX|file)/i]) {
      expect(text).not.toMatch(bad);
    }
  });

  it('6 thẻ tính năng, có góp ý CV, thư xin việc và vòng code', () => {
    render(<LandingPage />);
    const region = screen.getByRole('region', { name: /Luyện tập cùng AI/ });
    expect(within(region).getAllByRole('heading', { level: 3 })).toHaveLength(6);
    for (const name of [/Góp ý CV/, /Thư xin việc/, /Vòng code/]) {
      expect(within(region).getByRole('heading', { level: 3, name })).toBeInTheDocument();
    }
    expect(region).toHaveTextContent(/Python/);
    expect(region).toHaveTextContent(/JavaScript/);
  });

  it('bảng giá khi chưa mở bán: có gói miễn phí, Pro "Sắp mở bán", không có giá', () => {
    render(<LandingPage moBanPro={false} />);
    const region = screen.getByRole('region', { name: 'Bảng giá' });
    expect(region).toHaveTextContent(/3 buổi mỗi ngày/);
    expect(region).toHaveTextContent(/10 buổi mỗi ngày/);
    expect(region).toHaveTextContent(/Sắp mở bán/);
    expect(document.body).not.toHaveTextContent(/99\.000/);
  });

  it('bảng giá khi đã mở bán: Pro 99.000 đ / 30 ngày, hỏi đáp nhắc gói Pro', () => {
    render(<LandingPage moBanPro />);
    const region = screen.getByRole('region', { name: 'Bảng giá' });
    expect(region).toHaveTextContent(/99\.000 đ\s*\/ 30 ngày/);
    expect(region).not.toHaveTextContent(/Sắp mở bán/);
    const fee = screen.getByText('Có mất phí không?', { selector: 'summary' }).closest('details')!;
    expect(fee).toHaveTextContent(/3 buổi mỗi ngày/);
    expect(fee).toHaveTextContent(/Pro/);
  });

  it('mặc định chưa mở bán (không đặt NEXT_PUBLIC_MO_BAN_PRO)', () => {
    render(<LandingPage />);
    expect(screen.getByRole('region', { name: 'Bảng giá' })).toHaveTextContent(/Sắp mở bán/);
  });

  it('chân trang: chính sách dữ liệu, liên hệ, năm', () => {
    render(<LandingPage />);
    const footer = screen.getByRole('contentinfo');
    expect(within(footer).getByRole('link', { name: 'Chính sách dữ liệu cá nhân' })).toHaveAttribute('href', '/chinh-sach-du-lieu');
    expect(footer).toHaveTextContent(/Liên hệ/);
    expect(footer).toHaveTextContent(/© 2026 Luyện phỏng vấn với AI/);
  });

  it('không gọi API (trang tĩnh)', () => {
    const f = vi.spyOn(globalThis, 'fetch');
    render(<LandingPage />);
    expect(f).not.toHaveBeenCalled();
  });
});
