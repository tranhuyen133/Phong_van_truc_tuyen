import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, progressApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { activity, emptyProgress, me, progress } from './fixtures';
import { ProgressPage } from './progress-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/tien-bo' };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(progressApi, 'activity').mockResolvedValue(activity());
});

describe('ProgressPage (/tien-bo)', () => {
  it('tiêu đề, biểu đồ có bảng số liệu, chú thích từng tiêu chí với điểm gần nhất và mức thay đổi', async () => {
    const get = vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<ProgressPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Tiến bộ luyện tập' })).toBeInTheDocument();
    expect(await screen.findByRole('table', { name: /Điểm từng tiêu chí/ })).toBeInTheDocument();
    // Kiểm sau khi bảng hiện: get chạy trong useEffect, sau lần render đầu đã có tiêu đề; bảng chỉ có khi dữ liệu của get đã về.
    expect(get).toHaveBeenCalledWith('tok', { limit: 8 });
    const legend = screen.getByRole('list', { name: 'Chú thích tiêu chí' });
    expect(within(legend).getByText(/Giải quyết vấn đề/).closest('li')).toHaveTextContent('4/4');
    expect(within(legend).getByText(/Giải quyết vấn đề/).closest('li')).toHaveTextContent('+2');
    expect(within(legend).getByText(/Kiến thức nền tảng/).closest('li')).toHaveTextContent('−1');
  });

  it('menu: mục Tiến bộ bấm được và đang sáng', async () => {
    vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<ProgressPage />);
    await screen.findByRole('heading', { level: 1, name: 'Tiến bộ luyện tập' });
    const links = screen.getAllByRole('link', { name: /Tiến bộ/ });
    expect(links.length).toBeGreaterThan(0);
    links.forEach((l) => {
      expect(l).toHaveAttribute('href', '/tien-bo');
      expect(l).toHaveAttribute('aria-current', 'page');
    });
  });

  it('bấm "Xem 30 buổi" gọi lại với limit 30', async () => {
    const get = vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<ProgressPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Xem 30 buổi' }));
    expect(get).toHaveBeenLastCalledWith('tok', { trackId: 't-be', limit: 30 });
    expect(await screen.findByRole('button', { name: 'Xem 8 buổi' })).toBeInTheDocument();
  });

  it('có 2 vị trí: hiện nút chuyển; bấm vị trí khác gọi lại theo trackId', async () => {
    const two = progress({
      practicedTracks: [
        { id: 't-be', nameVi: 'Lập trình viên Backend', sessions: 3 },
        { id: 't-fe', nameVi: 'Lập trình viên Frontend', sessions: 1 },
      ],
    });
    const get = vi.spyOn(progressApi, 'get').mockResolvedValue(two);
    render(<ProgressPage />);
    const tabs = await screen.findByRole('radiogroup', { name: 'Vị trí' });
    expect(within(tabs).getByRole('radio', { name: /Backend/ })).toBeChecked();
    await userEvent.click(within(tabs).getByRole('radio', { name: /Frontend/ }));
    expect(get).toHaveBeenLastCalledWith('tok', { trackId: 't-fe', limit: 8 });
  });

  it('chưa có buổi chấm: lời mời luyện buổi đầu', async () => {
    vi.spyOn(progressApi, 'get').mockResolvedValue(emptyProgress);
    render(<ProgressPage />);
    // Spec vong-code: trang tiến bộ chỉ tính buổi hỏi đáp; người chỉ mới làm vòng code không được bị báo "chưa có buổi nào".
    expect(await screen.findByText(/Bạn chưa có buổi hỏi đáp nào được chấm/)).toBeInTheDocument();
    expect(screen.getByText(/vòng code xem ở trang nhận xét của từng buổi/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bắt đầu buổi luyện/ })).toHaveAttribute('href', '/luyen-tap/thiet-lap');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('mới 1 buổi: hiện điểm và nhắc cần ít nhất 2 buổi', async () => {
    const one = progress();
    one.points = one.points.slice(-1);
    vi.spyOn(progressApi, 'get').mockResolvedValue(one);
    render(<ProgressPage />);
    expect(await screen.findByText(/cần ít nhất 2 buổi/)).toBeInTheDocument();
  });

  it('lịch nhiệt 140 ô và dòng tóm tắt chuỗi', async () => {
    vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<ProgressPage />);
    const map = await screen.findByRole('img', { name: /Các ngày đã luyện/ });
    expect(map.querySelectorAll('[data-day]')).toHaveLength(140);
    expect(screen.getByText(/2 buổi trong 20 tuần · Chuỗi hiện tại 2 ngày/)).toBeInTheDocument();
  });

  it('điểm mạnh / cần cải thiện từ buổi gần nhất, nêu tiêu chí mạnh và yếu nhất', async () => {
    vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<ProgressPage />);
    const strong = await screen.findByRole('region', { name: 'Điểm mạnh' });
    expect(strong).toHaveTextContent('Giải quyết vấn đề');
    expect(strong).toHaveTextContent('Trình bày có cấu trúc');
    const weak = screen.getByRole('region', { name: 'Cần cải thiện' });
    expect(weak).toHaveTextContent('Kiến thức nền tảng');
    expect(within(weak).getAllByRole('listitem')).toHaveLength(3);
  });

  it('lịch sử: mới → cũ, điểm, thời lượng (quá 90 phút ghi "> 90 phút"), nút Xem mở nhận xét', async () => {
    vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<ProgressPage />);
    const history = await screen.findByRole('region', { name: 'Lịch sử buổi luyện' });
    const rows = within(history).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('07/12/2026');
    expect(rows[0]).toHaveTextContent('2,5/4');
    expect(rows[0]).toHaveTextContent('20 phút');
    expect(rows[1]).toHaveTextContent('> 90 phút');
    expect(within(rows[0]).getByRole('link', { name: /Xem/ })).toHaveAttribute('href', '/luyen-tap/s3/nhan-xet');
  });
});
