import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, practiceApi, resumeApi, savedJobApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { savedJob, summary } from '../cv/fixtures';
import { me, session, tracks } from './fixtures';
import { SetupForm } from './setup-form';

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
  vi.spyOn(practiceApi, 'tracks').mockResolvedValue(tracks);
  vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 1, remaining: 2 });
});

const saved = summary({ id: 'cv-1', title: 'CV Backend' });
const draft = summary({ id: 'cv-2', title: 'CV nháp', confirmedAt: null });

describe('SetupForm — chọn CV (FR-39)', () => {
  it('chỉ liệt kê CV đã lưu; mặc định "Không dùng CV"; chọn CV thì gửi resumeId', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([saved, draft]);
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'moi' }));
    render(<SetupForm />);
    const group = await screen.findByRole('group', { name: 'Dùng CV (không bắt buộc)' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Không dùng CV' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'CV nháp' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'CV Backend' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện' }));
    expect(create).toHaveBeenCalledWith('tok', expect.objectContaining({ resumeId: 'cv-1' }));
  });

  it('để "Không dùng CV" thì không gửi resumeId', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([saved]);
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'moi' }));
    render(<SetupForm />);
    await screen.findByRole('radio', { name: 'CV Backend' });
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện' }));
    expect(create.mock.calls[0][1]).not.toHaveProperty('resumeId');
  });

  it('chưa có CV đã lưu: câu báo và link "Tải CV" tới /cv', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([draft]);
    render(<SetupForm />);
    expect(await screen.findByText('Bạn chưa có CV đã lưu.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tải CV' })).toHaveAttribute('href', '/cv');
  });

  it('gọi danh sách CV lỗi: ẩn mục CV, vẫn tạo buổi được', async () => {
    vi.spyOn(resumeApi, 'list').mockRejectedValue(new ApiError(500, ['Lỗi']));
    render(<SetupForm />);
    await screen.findByRole('radio', { name: /Lập trình viên Backend/ });
    expect(screen.queryByText(/Dùng CV/)).not.toBeInTheDocument();
    expect(screen.queryByText('Bạn chưa có CV đã lưu.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bắt đầu luyện' })).toBeEnabled();
  });

  it('vòng code: không hiện mục CV và không gửi resumeId', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([saved]);
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'moi' }));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: 'CV Backend' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Viết code' }));
    expect(screen.queryByRole('group', { name: 'Dùng CV (không bắt buộc)' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện' }));
    expect(create.mock.calls[0][1]).not.toHaveProperty('resumeId');
  });
});

describe('SetupForm: chọn JD đã lưu (specs/cv-day-du, GĐ 1)', () => {
  it('chọn JD đã lưu thì điền vào ô mô tả và gửi jdText; sửa tay thì ô chọn về "Tự dán"', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    vi.spyOn(savedJobApi, 'list').mockResolvedValue([savedJob()]);
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'moi' }));
    render(<SetupForm />);
    const pick = await screen.findByRole('combobox', { name: 'Chọn JD đã lưu' });
    await userEvent.selectOptions(pick, 'j1');
    const box = screen.getByLabelText('Mô tả công việc (không bắt buộc)');
    expect(box).toHaveValue('Cần Go, Kafka, Redis.');
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu luyện' }));
    expect(create).toHaveBeenCalledWith('tok', expect.objectContaining({ jdText: 'Cần Go, Kafka, Redis.' }));
    await userEvent.type(box, ' Thêm');
    expect(pick).toHaveValue('');
  });

  it('chưa lưu JD nào: không hiện ô chọn', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    vi.spyOn(savedJobApi, 'list').mockResolvedValue([]);
    render(<SetupForm />);
    await screen.findByText('Bạn chưa có CV đã lưu.');
    expect(screen.queryByRole('combobox', { name: 'Chọn JD đã lưu' })).not.toBeInTheDocument();
  });
});
