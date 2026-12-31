import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, progressApi, type Progress } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { activity, emptyProgress, me, progress } from './fixtures';
import { ProgressPage } from './progress-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/tien-bo' };
});

const sd = { id: 't-sd', slug: 'thiet-ke-he-thong', nameVi: 'Thiết kế hệ thống (Backend)' };
const be = { id: 't-be', slug: 'backend', nameVi: 'Lập trình viên Backend' };
/** Backend giả: hỏi đáp có Backend và Thiết kế hệ thống (mới nhất), code có 2 buổi. */
function api(over: { verbal?: Progress; code?: Progress } = {}) {
  const both = [{ ...sd, sessions: 1 }, { ...be, sessions: 3 }];
  return vi.spyOn(progressApi, 'get').mockImplementation((_t, q = {}) => {
    if (q.mode === 'CODE') return Promise.resolve(over.code ?? progress({ criteria: [{ key: 'dung', name: 'Đúng đắn' }] }));
    if (over.verbal) return Promise.resolve(over.verbal);
    const track = q.trackId === 't-be' ? be : sd;
    return Promise.resolve(progress({ track: { ...track, nameEn: '' }, practicedTracks: both }));
  });
}

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(progressApi, 'activity').mockResolvedValue(activity());
});

describe('Tiến bộ theo loại buổi (spec goc-luyen-tap)', () => {
  it('mở trang: sáng đúng loại của buổi mới nhất; vị trí Thiết kế hệ thống không lẫn vào nút chọn vị trí', async () => {
    api();
    render(<ProgressPage />);
    const types = await screen.findByRole('radiogroup', { name: 'Loại buổi' });
    expect(await within(types).findByRole('radio', { name: 'Thiết kế hệ thống' })).toBeChecked();
    expect(screen.queryByRole('radiogroup', { name: 'Vị trí' })).toBeNull();
  });

  it('chuyển Hỏi đáp: gọi vị trí hỏi đáp gần nhất; chuyển Viết code: gọi mode CODE, bảng lịch sử ghi loại', async () => {
    const get = api();
    render(<ProgressPage />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Hỏi đáp' }));
    expect(get).toHaveBeenLastCalledWith('tok', { trackId: 't-be', limit: 8 });
    await userEvent.click(screen.getByRole('radio', { name: 'Viết code' }));
    expect(get).toHaveBeenLastCalledWith('tok', { limit: 8, mode: 'CODE' });
    expect(await screen.findByRole('heading', { name: 'Điểm 1 tiêu chí theo thời gian' })).toBeInTheDocument();
    const rows = within(screen.getByRole('region', { name: 'Lịch sử buổi luyện' })).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Viết code');
  });

  it('chỉ mới làm vòng code: loại Hỏi đáp báo trống nhưng vẫn chuyển sang Viết code xem được', async () => {
    api({ verbal: emptyProgress });
    render(<ProgressPage />);
    expect(await screen.findByText(/Bạn chưa có buổi hỏi đáp nào được chấm/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Viết code' }));
    expect(await screen.findByRole('region', { name: 'Lịch sử buổi luyện' })).toBeInTheDocument();
  });

  it('chưa có buổi thiết kế hệ thống: báo trống đúng loại, không gọi API thừa', async () => {
    const get = vi.spyOn(progressApi, 'get').mockResolvedValue(progress());
    render(<ProgressPage />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Thiết kế hệ thống' }));
    expect(screen.getByText(/Bạn chưa có buổi thiết kế hệ thống nào được chấm/)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('lịch có nhãn tháng', async () => {
    api();
    render(<ProgressPage />);
    const map = await screen.findByRole('img', { name: /Các ngày đã luyện/ });
    expect(map).toHaveTextContent('Thg 8');
    expect(map).toHaveTextContent('Thg 12');
  });
});
