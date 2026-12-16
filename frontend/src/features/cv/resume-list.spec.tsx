import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resumeApi } from '@/lib/api';
import { router } from '@/test/mocks';
import { detail, summary } from './fixtures';
import { ResumeList } from './resume-list';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, usePathname: () => '/cv' };
});

beforeEach(() => {
  vi.restoreAllMocks();
  router.push.mockReset();
});

const pdf = (bytes = 10) => new File([new Uint8Array(bytes)], 'CV Lan.pdf', { type: 'application/pdf' });

describe('ResumeList (/cv, FR-38)', () => {
  it('chưa có CV: khối trống và ô chọn file có nói rõ không lưu file gốc', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    render(<ResumeList token="tok" />);
    expect(await screen.findByText(/Bạn chưa có CV nào/)).toBeInTheDocument();
    expect(screen.getByLabelText('Chọn file CV (PDF hoặc DOCX, tối đa 2 MB)')).toHaveAttribute('accept', '.pdf,.docx');
    expect(screen.getByText(/Không lưu file gốc/)).toBeInTheDocument();
  });

  it('danh sách: tên, trạng thái, link tới trang kiểm tra', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary(), summary({ id: 'r2', title: 'CV Frontend', confirmedAt: null })]);
    render(<ResumeList token="tok" />);
    const list = await screen.findByRole('list', { name: 'CV đã tải' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Đã lưu');
    expect(items[1]).toHaveTextContent('Chưa kiểm tra');
    expect(within(items[1]).getByRole('link', { name: 'CV Frontend' })).toHaveAttribute('href', '/cv/r2');
  });

  it('FR-40: mỗi CV có link "Góp ý" tới /cv/[id]/gop-y', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary()]);
    render(<ResumeList token="tok" />);
    expect(await screen.findByRole('link', { name: 'Góp ý CV Backend' })).toHaveAttribute('href', '/cv/r1/gop-y');
  });

  it('tải lên lần đầu: 403 RESUME_CONSENT_REQUIRED → hộp đồng ý → đồng ý thì tải lại và sang trang kiểm tra', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    const upload = vi
      .spyOn(resumeApi, 'upload')
      .mockRejectedValueOnce(new ApiError(403, ['Bạn cần đồng ý.'], 'RESUME_CONSENT_REQUIRED'))
      .mockResolvedValueOnce(detail({ id: 'r9' }));
    const consent = vi.spyOn(resumeApi, 'consent').mockResolvedValue({ resumeConsentAt: '2026-12-16T00:00:00.000Z' });
    render(<ResumeList token="tok" />);
    await userEvent.upload(await screen.findByLabelText(/Chọn file CV/), pdf());
    const dialog = await screen.findByRole('dialog', { name: 'Cho phép gửi CV tới AI?' });
    expect(dialog).toHaveTextContent(/email và số điện thoại được ẩn/);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đồng ý và tải lên' }));
    expect(consent).toHaveBeenCalledWith('tok');
    expect(upload).toHaveBeenCalledTimes(2);
    expect(router.push).toHaveBeenCalledWith('/cv/r9');
  });

  it('file quá 2 MB: báo ngay, không gọi API', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    const upload = vi.spyOn(resumeApi, 'upload');
    render(<ResumeList token="tok" />);
    await userEvent.upload(await screen.findByLabelText(/Chọn file CV/), pdf(2 * 1024 * 1024 + 1));
    expect(await screen.findByRole('alert')).toHaveTextContent('File quá 2 MB');
    expect(upload).not.toHaveBeenCalled();
  });

  it.each([
    [415, 'Chỉ nhận file PDF hoặc DOCX.'],
    [422, 'CV là ảnh hoặc không đọc được chữ.'],
    [409, 'Bạn đã có 5 CV.'],
    [429, 'Bạn tải CV quá nhiều lần trong một giờ.'],
    [503, 'Hệ thống tạm ngưng.'],
  ])('lỗi %i: hiện đúng câu của server', async (status, msg) => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    vi.spyOn(resumeApi, 'upload').mockRejectedValue(new ApiError(status, [msg]));
    render(<ResumeList token="tok" />);
    await userEvent.upload(await screen.findByLabelText(/Chọn file CV/), pdf());
    expect(await screen.findByRole('alert')).toHaveTextContent(msg);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('xóa CV có xác nhận, xóa xong biến khỏi danh sách', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary()]);
    const remove = vi.spyOn(resumeApi, 'remove').mockResolvedValue(undefined);
    render(<ResumeList token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa CV Backend' }));
    const dialog = await screen.findByRole('dialog', { name: 'Xóa CV này?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));
    expect(remove).toHaveBeenCalledWith('tok', 'r1');
    expect(await screen.findByText(/Bạn chưa có CV nào/)).toBeInTheDocument();
  });
});

describe('ResumeList: lối vào thư xin việc (FR-41)', () => {
  it('có liên kết "Viết thư xin việc" tới /cv/thu-xin-viec', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    render(<ResumeList token="tok" />);
    expect(await screen.findByRole('link', { name: /Viết thư xin việc/ })).toHaveAttribute('href', '/cv/thu-xin-viec');
  });
});
