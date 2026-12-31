import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resumeApi, savedJobApi } from '@/lib/api';
import { detail, details, savedJob, summary } from './fixtures';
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
  vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
  vi.spyOn(savedJobApi, 'list').mockResolvedValue([]);
  vi.spyOn(resumeApi, 'aiQuota').mockResolvedValue({ limit: 2, usedToday: 0, remaining: 2 });
});

/** Nội dung các ô đoạn thư, theo thứ tự. */
const paragraphs = () => screen.getAllByLabelText(/^Đoạn \d+$/).map((e) => (e as HTMLTextAreaElement).value);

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
    const box = await screen.findByLabelText('Đoạn 2');
    expect(paragraphs()).toEqual(['Kính gửi [Tên công ty],', 'Tôi xin ứng tuyển.', 'Trân trọng,\nTrần Thị Lan\nlan@vidu.test · 0900 000 001']);
    expect(screen.getByText(`${wordCount(paragraphs().join(' '))} từ`)).toBeInTheDocument();
    expect(screen.getByText(/Còn 1\/2 lượt AI cho CV hôm nay/)).toBeInTheDocument();
    expect(screen.getByText(/Thư không được lưu/)).toBeInTheDocument();

    await userEvent.clear(box);
    await userEvent.type(box, 'Thư đã sửa');
    await userEvent.click(screen.getByRole('button', { name: /Sao chép/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('Kính gửi [Tên công ty],\n\nThư đã sửa\n\nTrân trọng,\nTrần Thị Lan\nlan@vidu.test · 0900 000 001'));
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

describe('CoverLetter: JD đã lưu, viết lại một đoạn (specs/cv-day-du, GĐ 2)', () => {
  const made = { letter: LETTER, quota: { limit: 2, usedToday: 1, remaining: 1 } };
  async function make() {
    vi.spyOn(resumeApi, 'coverLetter').mockResolvedValue(made);
    render(<CoverLetter token="tok" userName="Lan T." />);
    await userEvent.type(await screen.findByLabelText('Mô tả công việc (JD)'), 'Cần Go');
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    return screen.findByLabelText('Đoạn 2');
  }

  it('chọn JD đã lưu thì điền vào ô JD và gửi đi; không mời lưu lại', async () => {
    vi.mocked(savedJobApi.list).mockResolvedValue([savedJob()]);
    const create = vi.spyOn(resumeApi, 'coverLetter').mockResolvedValue(made);
    render(<CoverLetter token="tok" />);
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Chọn JD đã lưu' }), 'j1');
    expect(screen.queryByRole('checkbox', { name: 'Lưu JD này' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    expect(create).toHaveBeenCalledWith('tok', 'r1', expect.objectContaining({ jdText: 'Cần Go, Kafka, Redis.' }));
  });

  it('dán JD mới và chọn "Lưu JD này": cần tên vị trí; lưu một lần rồi tạo thư; lưu lỗi vẫn có thư', async () => {
    const save = vi.spyOn(savedJobApi, 'create').mockRejectedValueOnce(new ApiError(409, ['Bạn đã lưu 10 JD.'])).mockResolvedValue(savedJob({ id: 'j9', jdText: 'Cần Go' }));
    const create = vi.spyOn(resumeApi, 'coverLetter').mockResolvedValue(made);
    render(<CoverLetter token="tok" />);
    await userEvent.type(await screen.findByLabelText('Mô tả công việc (JD)'), 'Cần Go');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Lưu JD này' }));
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    expect(await screen.findByText('Nhập tên vị trí để lưu JD')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Tên vị trí'), 'Backend');
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    expect(save).toHaveBeenCalledWith('tok', { title: 'Backend', company: '', jdText: 'Cần Go' });
    expect(await screen.findByText(/Bạn đã lưu 10 JD/)).toBeInTheDocument();
    expect(create).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole('checkbox', { name: 'Lưu JD này' })).toBeNull();
  });

  it('CV chưa có họ tên: dùng tên tài khoản; không tải được CV thì giữ chỗ trống', async () => {
    vi.mocked(resumeApi.get).mockResolvedValue(detail({ details: details({ fullName: '' }), contact: { email: '', phone: '', location: '', link: '' } }));
    await make();
    expect(paragraphs()[2]).toBe('Trân trọng,\nLan T.');
    vi.mocked(resumeApi.get).mockRejectedValue(new Error('mạng'));
    await userEvent.click(screen.getByRole('button', { name: /Tạo thư/ }));
    await waitFor(() => expect(paragraphs()[2]).toBe('Trân trọng,\n[Họ và tên]'));
  });

  it('chọn đoạn 2, "Viết lại đoạn này": chỉ đoạn 2 đổi, hiện lượt viết lại; Hoàn tác trả lại chữ cũ', async () => {
    const box = await make();
    expect(screen.queryByRole('button', { name: /Viết lại đoạn này/ })).toBeNull();
    const before = paragraphs();
    const rewrite = vi
      .spyOn(resumeApi, 'rewriteParagraph')
      .mockResolvedValue({ paragraph: 'Tôi rất muốn ứng tuyển.', quota: { limit: 10, usedToday: 1, remaining: 9 } });
    await userEvent.click(box);
    expect(screen.getByText(/Đang chọn đoạn 2/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Viết lại đoạn này/ }));
    expect(rewrite).toHaveBeenCalledWith('tok', 'r1', { paragraph: 'Tôi xin ứng tuyển.', jdText: 'Cần Go', language: 'vi', tone: 'FORMAL' });
    await waitFor(() => expect(paragraphs()).toEqual([before[0], 'Tôi rất muốn ứng tuyển.', before[2]]));
    expect(screen.getByText(/Còn 9\/10 lượt viết lại hôm nay/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hoàn tác' }));
    expect(paragraphs()).toEqual(before);
  });

  it('viết lại bị lỗi: báo lỗi, giữ nguyên thư', async () => {
    const box = await make();
    const before = paragraphs();
    vi.spyOn(resumeApi, 'rewriteParagraph').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 10 lượt viết lại hôm nay.']));
    await userEvent.click(box);
    await userEvent.click(screen.getByRole('button', { name: /Viết lại đoạn này/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('hết 10 lượt viết lại');
    expect(paragraphs()).toEqual(before);
  });
});
