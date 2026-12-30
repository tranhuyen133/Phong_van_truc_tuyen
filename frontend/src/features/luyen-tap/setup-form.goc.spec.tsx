import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, practiceApi, type Track } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, setSearchParams } from '@/test/mocks';
import { me, session, tracks } from './fixtures';
import { SetupForm } from './setup-form';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

const design: Track = {
  id: 't-sd', industry: 'it', slug: 'thiet-ke-he-thong', nameVi: 'Thiết kế hệ thống (Backend)', nameEn: 'System Design (Backend)',
  levels: ['junior'], codeRound: false, criteria: [],
};

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'tracks').mockResolvedValue([...tracks, design]);
  vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 1, remaining: 2 });
});

describe('Thiết lập (spec goc-luyen-tap)', () => {
  it.each([['15 phút', 3], ['30 phút', 5], ['45 phút', 8]])('%s gửi %i câu chính', async (label, n) => {
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'x' }));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: label }));
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện' }));
    expect(create.mock.calls[0][1]).toMatchObject({ mainQuestionCount: n });
  });

  it('"Thiết kế hệ thống" nằm ở Loại buổi, không nằm trong Vị trí; chọn thì gửi đúng vị trí và cấp độ của nó', async () => {
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'x' }));
    render(<SetupForm />);
    const positions = await screen.findByRole('group', { name: 'Vị trí' });
    expect(within(positions).getAllByRole('radio')).toHaveLength(2);
    await userEvent.click(screen.getByRole('radio', { name: 'Thiết kế hệ thống' }));
    expect(within(screen.getByRole('group', { name: 'Cấp độ' })).getAllByRole('radio')).toHaveLength(1);
    expect(screen.getByRole('radio', { name: 'Junior' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện' }));
    expect(create).toHaveBeenCalledWith('tok', { trackId: 't-sd', level: 'junior', language: 'vi', mainQuestionCount: 5 });
  });

  it('Frontend không có Thiết kế hệ thống; đang chọn mà đổi sang Frontend thì về Hỏi đáp, cấp độ cũ còn nguyên', async () => {
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Thiết kế hệ thống' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Lập trình viên Frontend' }));
    expect(screen.queryByRole('radio', { name: 'Thiết kế hệ thống' })).toBeNull();
    expect(screen.getByRole('radio', { name: 'Hỏi đáp' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Fresher' })).toBeChecked();
  });

  it('viết code: thời lượng cố định 45 phút', async () => {
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Viết code' }));
    expect(screen.queryByRole('radio', { name: '30 phút' })).toBeNull();
    expect(screen.getByText(/Cố định 45 phút/)).toBeInTheDocument();
  });

  it('mở từ thẻ gợi ý (?viTri=): chọn sẵn vị trí; trỏ vị trí Thiết kế hệ thống thì chọn sẵn loại đó; mã lạ thì bỏ qua', async () => {
    setSearchParams('viTri=t-fe');
    const a = render(<SetupForm />);
    expect(await screen.findByRole('radio', { name: 'Lập trình viên Frontend' })).toBeChecked();
    a.unmount();
    setSearchParams('viTri=t-sd');
    const b = render(<SetupForm />);
    expect(await screen.findByRole('radio', { name: 'Thiết kế hệ thống' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Lập trình viên Backend' })).toBeChecked();
    b.unmount();
    setSearchParams('viTri=khong-co');
    render(<SetupForm />);
    expect(await screen.findByRole('radio', { name: 'Lập trình viên Backend' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Hỏi đáp' })).toBeChecked();
  });
});
