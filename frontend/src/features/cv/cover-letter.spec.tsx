import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resumeApi } from '@/lib/api';
import { summary } from './fixtures';
import { CoverLetter, wordCount } from './cover-letter';

// specs/thu-xin-viec (FR-41, màn 20).
const LETTER = 'Kính gửi [Tên công ty],\n\nTôi xin ứng tuyển.\n\nTrân trọng,\n[Họ và tên]';
const writeText = vi.fn().mockResolvedValue(undefined);

beforeEach(() => {
  vi.restoreAllMocks();
  writeText.mockClear();
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  vi.spyOn(resumeApi, 'list').mockResolvedValue([
    summary({ id: 'r1', title: 'CV Backend' }),
    summary({ id: 'r2', title: 'CV nháp', confirmedAt: null }),
    summary({ id: 'r3', title: 'CV Frontend' }),
  ]);
  vi.spyOn(resumeApi, 'aiQuota').mockResolvedValue({ limit: 2, usedToday: 0, remaining: 2 });
});

describe('CoverLetter (/cv/thu-xin-viec)', () => {
  it('chỉ liệt kê CV đã lưu; hiện lượt AI còn lại', async () => {
    render(<CoverLetter token="tok" />);
    const select = await screen.findByLabelText('Chọn CV');
    const names = Array.from((select as HTMLSelectElement).options).map((o) => o.textContent);
    expect(names).toEqual(['CV Backend', 'CV Frontend']);
    expect(screen.getByText(/Còn 2\/2 lượt AI cho CV hôm nay/)).toBeInTheDocument();
  });

  it('chưa có CV đã lưu: báo và dẫn tới CV của tôi, không có form', async () => {
    vi.mocked(resumeApi.list).mockResolvedValue([summary({ confirmedAt: null })]);
    render(<CoverLetter token="tok" />);
    expect(await screen.findByText(/chưa có CV nào đã lưu/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /CV của tôi/ })).toHaveAttribute('href', '/cv');
    expect(screen.queryByRole('button', { name: /Tạo thư/ })).toBeNull();
  });

  it('thiếu JD: báo lỗi, không gọi API', async () => {
    const create = vi.spyOn(resumeApi, 'coverLetter');
    render(<CoverLetter token="tok" />);
    await userEvent.click(await screen.findByRole('button', { name: /Tạo thư/ }));
    expect(await screen.findByText('Dán mô tả công việc (JD)')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('tạo thư với lựa chọn đã chọn: hiện thư sửa được, số từ, lượt còn lại; Sao chép chép bản đang sửa', async () => {
    const create = vi.spyOn(resumeApi, 'coverLetter').mockResolvedValue({ letter: LETTER, quota: { limit: 2, usedToday: 1, remaining: 1 } });
    render(<CoverLetter token="tok" />);
    await userEvent.selectOptions(await screen.findByLabelText('Chọn CV'), 'r3');
    await userEvent.type(screen.getByLabelText('Mô tả công việc (JD)'), 'Tuyển Frontend React');
    await userEvent.click(screen.getByRole('radio', { name: 'Tiếng Anh' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Thân thiện' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Ngắn (~150 từ)' }));
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));

    expect(create).toHaveBeenCalledWith('tok', 'r3', { jdText: 'Tuyển Frontend React', language: 'en', tone: 'FRIENDLY', length: 'SHORT' });
    const box = (await screen.findByLabelText('Bản nháp thư')) as HTMLTextAreaElement;
    expect(box.value).toBe(LETTER);
    expect(screen.getByText(`${wordCount(LETTER)} từ`)).toBeInTheDocument();
    expect(screen.getByText(/Còn 1\/2 lượt AI cho CV hôm nay/)).toBeInTheDocument();
    expect(screen.getByText(/Thư không được lưu/)).toBeInTheDocument();

    await userEvent.clear(box);
    await userEvent.type(box, 'Thư đã sửa');
    await userEvent.click(screen.getByRole('button', { name: /Sao chép/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Thư đã sửa'));
    expect(await screen.findByText('Đã chép')).toBeInTheDocument();
  });

  it('429: hiện câu của server và khóa nút Tạo thư', async () => {
    vi.spyOn(resumeApi, 'coverLetter').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 2 lượt AI cho CV hôm nay.']));
    render(<CoverLetter token="tok" />);
    await userEvent.type(await screen.findByLabelText('Mô tả công việc (JD)'), 'JD');
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('hết 2 lượt AI cho CV');
    expect(screen.getByRole('button', { name: /Tạo thư/ })).toBeDisabled();
  });

  it('đếm từ: bỏ khoảng trắng thừa, chuỗi rỗng là 0', () => {
    expect(wordCount('  Kính gửi\n\n[Tên công ty],  ')).toBe(5);
    expect(wordCount('   ')).toBe(0);
  });
});

describe('CoverLetter: chép thất bại', () => {
  it('trình duyệt từ chối chép: báo chép tay, không báo "Đã chép"', async () => {
    writeText.mockRejectedValueOnce(new Error('denied'));
    vi.spyOn(resumeApi, 'coverLetter').mockResolvedValue({ letter: LETTER, quota: { limit: 2, usedToday: 1, remaining: 1 } });
    render(<CoverLetter token="tok" />);
    await userEvent.type(await screen.findByLabelText('Mô tả công việc (JD)'), 'JD');
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Sao chép/ }));
    expect(await screen.findByText(/Không chép được/)).toBeInTheDocument();
    expect(screen.queryByText('Đã chép')).toBeNull();
  });
});
