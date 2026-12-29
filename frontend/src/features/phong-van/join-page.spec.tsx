import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, inviteApi, type PublicUser } from '@/lib/api';
import { JoinView } from './join-page';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const INFO = { workspaceName: 'Công ty Demo', hasLogo: false, emailMasked: 'la***@demo.vn', expiresAt: '2027-01-05T03:00:00.000Z' };
const LAN = { id: 'u1', name: 'Lan', email: 'lan@demo.vn', role: 'JOB_SEEKER', emailVerified: true } as PublicUser;

beforeEach(() => {
  vi.restoreAllMocks();
  replace.mockReset();
  localStorage.clear();
  sessionStorage.clear();
  vi.spyOn(inviteApi, 'info').mockResolvedValue(INFO);
});

describe('JoinView (/tham-gia/[token])', () => {
  it('chưa đăng nhập: nêu tổ chức, email được mời, link đăng nhập quay lại đúng trang', async () => {
    render(<JoinView token="abc" />);
    expect(await screen.findByRole('heading', { name: 'Công ty Demo mời bạn làm phỏng vấn viên' })).toBeInTheDocument();
    expect(screen.getByText('la***@demo.vn')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Đăng nhập để nhận' })).toHaveAttribute('href', '/dang-nhap?next=%2Ftham-gia%2Fabc');
    expect(screen.getByRole('link', { name: 'Đăng ký tài khoản' })).toHaveAttribute('href', '/dang-ky');
  });

  it('đã đăng nhập: nói rõ không luyện tập được, bấm nhận thì vào không gian phỏng vấn', async () => {
    localStorage.setItem('interviewhub.token', 'tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(LAN);
    const accept = vi.spyOn(inviteApi, 'accept').mockResolvedValue({ ok: true });
    render(<JoinView token="abc" />);
    expect(await screen.findByText(/không luyện tập được/)).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Nhận lời mời' }));
    expect(accept).toHaveBeenCalledWith('tok', 'abc');
    expect(replace).toHaveBeenCalledWith('/phong-van/cau-hoi');
  });

  it('sai email: hiện câu của server, đổi được tài khoản', async () => {
    localStorage.setItem('interviewhub.token', 'tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(LAN);
    vi.spyOn(inviteApi, 'accept').mockRejectedValue(new ApiError(403, ['Lời mời này gửi cho email khác.']));
    render(<JoinView token="abc" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Nhận lời mời' }));
    expect(await screen.findByText('Lời mời này gửi cho email khác.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dùng tài khoản khác' }));
    expect(localStorage.getItem('interviewhub.token')).toBeNull();
    expect(replace).toHaveBeenCalledWith('/dang-nhap?next=%2Ftham-gia%2Fabc');
  });

  it('link hỏng hoặc hết hạn', async () => {
    vi.spyOn(inviteApi, 'info').mockRejectedValue(new ApiError(404, ['Lời mời không tồn tại, đã hết hạn hoặc đã dùng.']));
    render(<JoinView token="abc" />);
    expect(await screen.findByRole('heading', { name: 'Lời mời không dùng được' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nhận lời mời' })).not.toBeInTheDocument();
  });
});
