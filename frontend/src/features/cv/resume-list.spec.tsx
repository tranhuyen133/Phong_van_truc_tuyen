import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resumeApi, savedJobApi } from '@/lib/api';
import { router } from '@/test/mocks';
import { detail, savedJob, summary } from './fixtures';
import { ResumeList } from './resume-list';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, usePathname: () => '/cv' };
});

beforeEach(() => {
  vi.restoreAllMocks();
  router.push.mockReset();
  vi.spyOn(savedJobApi, 'list').mockResolvedValue([]);
});

const pdf = (bytes = 10) => new File([new Uint8Array(bytes)], 'CV Lan.pdf', { type: 'application/pdf' });

describe('ResumeList (/cv, FR-38)', () => {
  it('chưa có CV: khối trống và ô chọn file có nói rõ không lưu file gốc', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    render(<ResumeList token="tok" />);
    expect(await screen.findByText(/Bạn chưa có CV nào/)).toBeInTheDocument();
    expect(screen.getByLabelText('Chọn file CV (PDF hoặc DOCX, tối đa 5 MB)')).toHaveAttribute('accept', '.pdf,.docx');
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

  it('FR-40: mỗi CV có link "Chấm" tới /cv/[id]/gop-y', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary()]);
    render(<ResumeList token="tok" />);
    expect(await screen.findByRole('link', { name: 'Chấm CV Backend' })).toHaveAttribute('href', '/cv/r1/gop-y');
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

  it('file quá 5 MB: báo ngay, không gọi API', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    const upload = vi.spyOn(resumeApi, 'upload');
    render(<ResumeList token="tok" />);
    await userEvent.upload(await screen.findByLabelText(/Chọn file CV/), pdf(5 * 1024 * 1024 + 1));
    expect(await screen.findByRole('alert')).toHaveTextContent('File quá 5 MB');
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

describe('ResumeList: kéo thả và bước xử lý (specs/cv-day-du, GĐ 1)', () => {
  const zone = () => screen.findByRole('region', { name: 'Tải CV lên' });

  it('thả file vào khung: tải lên như chọn file; đang tải thì hiện 3 bước, không có phần trăm', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    let xong: (r: ReturnType<typeof detail>) => void = () => undefined;
    const upload = vi.spyOn(resumeApi, 'upload').mockReturnValue(new Promise((r) => (xong = r)));
    render(<ResumeList token="tok" />);
    const file = pdf();
    fireEvent.drop(await zone(), { dataTransfer: { files: [file] } });
    expect(upload).toHaveBeenCalledWith('tok', file);
    const steps = await screen.findByRole('list', { name: 'Các bước xử lý CV' });
    expect(within(steps).getAllByRole('listitem').map((x) => x.textContent)).toEqual([
      expect.stringContaining('1. Đọc tệp và tách thông tin'),
      expect.stringContaining('2. Kiểm tra'),
      expect.stringContaining('3. Chấm điểm'),
    ]);
    expect(within(steps).getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step');
    expect(document.body.textContent).not.toMatch(/\d+\s?%/);
    xong(detail({ id: 'r9' }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/cv/r9'));
  });

  it('thả file sai loại hoặc quá 5 MB: báo ngay, không gọi API', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    const upload = vi.spyOn(resumeApi, 'upload');
    render(<ResumeList token="tok" />);
    fireEvent.drop(await zone(), { dataTransfer: { files: [new File(['x'], 'cv.png', { type: 'image/png' })] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Chỉ nhận file PDF hoặc DOCX');
    fireEvent.drop(await zone(), { dataTransfer: { files: [pdf(5 * 1024 * 1024 + 1)] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('File quá 5 MB');
    expect(upload).not.toHaveBeenCalled();
  });
});

describe('ResumeList: mô tả công việc đã lưu (specs/cv-day-du, GĐ 1)', () => {
  const ref = { id: 'j1', title: 'Backend Engineer (Go)', company: 'FinPay' };
  const panel = () => screen.findByRole('region', { name: 'Mô tả công việc đã lưu' });

  it('thẻ CV hiện JD đang gắn hoặc "Chưa gắn JD"; gắn JD ngay trên thẻ', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary({ savedJob: ref }), summary({ id: 'r2', title: 'CV Khác' })]);
    vi.spyOn(savedJobApi, 'list').mockResolvedValue([savedJob()]);
    const save = vi.spyOn(resumeApi, 'save').mockResolvedValue(detail({ id: 'r2', title: 'CV Khác', savedJob: ref }));
    render(<ResumeList token="tok" />);
    const cards = within(await screen.findByRole('list', { name: 'CV đã tải' })).getAllByRole('listitem');
    expect(cards[0]).toHaveTextContent('JD: Backend Engineer (Go) · FinPay');
    expect(within(cards[0]).getByRole('link', { name: 'Chấm CV Backend' })).toHaveAttribute('href', '/cv/r1/gop-y?jd=j1');
    expect(within(cards[1]).getByText('Chưa gắn JD', { selector: 'span' })).toBeInTheDocument();
    expect(await panel()).toHaveTextContent('Đã gắn 1 CV');

    await userEvent.selectOptions(within(cards[1]).getByRole('combobox', { name: 'JD gắn với CV Khác' }), 'j1');
    expect(save).toHaveBeenCalledWith('tok', 'r2', { savedJobId: 'j1' });
    expect(await within(await panel()).findByText('Đã gắn 2 CV')).toBeInTheDocument();
  });

  it('thêm JD: thiếu ô thì báo lỗi, đủ thì gọi API và hiện trong cột', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    const create = vi.spyOn(savedJobApi, 'create').mockResolvedValue(savedJob());
    render(<ResumeList token="tok" />);
    await userEvent.click(within(await panel()).getByRole('button', { name: 'Thêm JD' }));
    const dialog = await screen.findByRole('dialog', { name: 'Thêm mô tả công việc' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu JD' }));
    expect(within(dialog).getByText('Nhập tên vị trí.')).toBeInTheDocument();
    expect(within(dialog).getByText('Dán mô tả công việc.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    await userEvent.type(within(dialog).getByLabelText('Tên vị trí'), 'Backend Engineer (Go)');
    await userEvent.type(within(dialog).getByLabelText('Công ty (không bắt buộc)'), 'FinPay');
    await userEvent.type(within(dialog).getByLabelText('Mô tả công việc'), 'Cần Go, Kafka, Redis.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu JD' }));
    expect(create).toHaveBeenCalledWith('tok', { title: 'Backend Engineer (Go)', company: 'FinPay', jdText: 'Cần Go, Kafka, Redis.' });
    expect(within(await panel()).getByText('Backend Engineer (Go)')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('JD thứ 11: hộp thoại vẫn mở và hiện câu của server', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([]);
    vi.spyOn(savedJobApi, 'create').mockRejectedValue(new ApiError(409, ['Bạn đã lưu 10 mô tả công việc.']));
    render(<ResumeList token="tok" />);
    await userEvent.click(within(await panel()).getByRole('button', { name: 'Thêm JD' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Tên vị trí'), 'A');
    await userEvent.type(within(dialog).getByLabelText('Mô tả công việc'), 'B');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu JD' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Bạn đã lưu 10 mô tả công việc.');
  });

  it('sửa và xóa JD: thẻ CV đang gắn đổi theo', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary({ savedJob: ref })]);
    vi.spyOn(savedJobApi, 'list').mockResolvedValue([savedJob()]);
    vi.spyOn(savedJobApi, 'update').mockResolvedValue(savedJob({ title: 'Go Dev', company: null }));
    const remove = vi.spyOn(savedJobApi, 'remove').mockResolvedValue(undefined);
    render(<ResumeList token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa Backend Engineer (Go)' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa mô tả công việc' });
    expect(within(dialog).getByLabelText('Mô tả công việc')).toHaveValue('Cần Go, Kafka, Redis.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu JD' }));
    const list = screen.getByRole('list', { name: 'CV đã tải' });
    expect(await within(list).findByText('JD: Go Dev')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Xóa Go Dev' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Xóa mô tả công việc này?' })).getByRole('button', { name: 'Xóa' }));
    expect(remove).toHaveBeenCalledWith('tok', 'j1');
    expect(await within(list).findByText('Chưa gắn JD', { selector: 'span' })).toBeInTheDocument();
  });

  it('"Đối chiếu CV" mở trang chấm của CV đang gắn (không có thì CV mới nhất), chọn sẵn JD', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary({ id: 'moi' }), summary({ id: 'gan', savedJob: ref })]);
    vi.spyOn(savedJobApi, 'list').mockResolvedValue([savedJob(), savedJob({ id: 'j2', title: 'Khác' })]);
    render(<ResumeList token="tok" />);
    expect(await screen.findByRole('link', { name: 'Đối chiếu CV với Backend Engineer (Go)' })).toHaveAttribute('href', '/cv/gan/gop-y?jd=j1');
    expect(screen.getByRole('link', { name: 'Đối chiếu CV với Khác' })).toHaveAttribute('href', '/cv/moi/gop-y?jd=j2');
  });

  it('tải JD lỗi: chỉ cột JD báo lỗi, danh sách CV vẫn hiện', async () => {
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary()]);
    vi.spyOn(savedJobApi, 'list').mockRejectedValue(new ApiError(500, ['Lỗi máy chủ']));
    render(<ResumeList token="tok" />);
    expect(await screen.findByRole('list', { name: 'CV đã tải' })).toBeInTheDocument();
    expect(await within(await panel()).findByRole('alert')).toHaveTextContent('Lỗi máy chủ');
  });
});

describe('ResumeList: điểm trên thẻ CV (specs/cv-day-du, GĐ 2)', () => {
  it('đã chấm thì hiện điểm x/4 và "Chấm lại"; chưa chấm thì "Chấm"', async () => {
    vi.spyOn(savedJobApi, 'list').mockResolvedValue([]);
    vi.spyOn(resumeApi, 'list').mockResolvedValue([summary({ id: 'a', title: 'CV A', latestScore: 2.8 }), summary({ id: 'b', title: 'CV B' })]);
    render(<ResumeList token="tok" />);
    expect(await screen.findByText('Điểm 2,8/4')).toBeInTheDocument();
    expect(screen.getAllByText(/^Điểm /)).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Chấm lại CV A' })).toHaveAttribute('href', '/cv/a/gop-y');
    expect(screen.getByRole('link', { name: 'Chấm CV B' })).toBeInTheDocument();
  });
});
