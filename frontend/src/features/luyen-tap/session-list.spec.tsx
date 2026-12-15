import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, practiceApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { me, summaries } from './fixtures';
import { SessionList } from './session-list';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
});

describe('SessionList (/luyen-tap)', () => {
  it('liệt kê buổi: vị trí, trạng thái, điểm; buổi xong dẫn tới nhận xét, buổi dở dẫn vào phòng', async () => {
    vi.spyOn(practiceApi, 'list').mockResolvedValue(summaries);
    render(<SessionList />);
    const rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Lập trình viên Backend');
    expect(rows[0]).toHaveTextContent('Đã chấm');
    expect(rows[0]).toHaveTextContent('2,8/4');
    expect(within(rows[0]).getByRole('link', { name: /Xem nhận xét/ })).toHaveAttribute('href', '/luyen-tap/s2/nhan-xet');
    expect(rows[1]).toHaveTextContent('Đang diễn ra');
    expect(within(rows[1]).getByRole('link', { name: /Tiếp tục/ })).toHaveAttribute('href', '/luyen-tap/s1');
  });

  it('xóa một buổi: hỏi xác nhận rồi bỏ khỏi danh sách', async () => {
    vi.spyOn(practiceApi, 'list').mockResolvedValue(summaries);
    const remove = vi.spyOn(practiceApi, 'remove').mockResolvedValue(undefined);
    render(<SessionList />);
    const rows = await screen.findAllByRole('listitem');
    await userEvent.click(within(rows[0]).getByRole('button', { name: /Xóa buổi/ }));
    const dialog = screen.getByRole('dialog', { name: 'Xóa buổi luyện?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa vĩnh viễn' }));
    expect(remove).toHaveBeenCalledWith('tok', 's2');
    expect(await screen.findAllByRole('listitem')).toHaveLength(1);
  });

  it('chưa có buổi nào: lời mời bắt đầu', async () => {
    vi.spyOn(practiceApi, 'list').mockResolvedValue([]);
    render(<SessionList />);
    expect(await screen.findByText(/Bạn chưa có buổi luyện nào/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Bắt đầu buổi đầu tiên/ })).toHaveAttribute('href', '/luyen-tap/thiet-lap');
  });
});

describe('SessionList: vòng code', () => {
  it('buổi vòng code có nhãn "Vòng code"; buổi hỏi đáp không có', async () => {
    vi.spyOn(practiceApi, 'list').mockResolvedValue([{ ...summaries[0], mode: 'CODE' }, summaries[1]]);
    render(<SessionList />);
    const rows = await screen.findAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Vòng code');
    expect(rows[1]).not.toHaveTextContent('Vòng code');
  });
});
