import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resumeApi, savedJobApi, type ResumeReview, type ResumeReviewList } from '@/lib/api';
import { detail, savedJob } from './fixtures';
import { ResumeFeedback } from './resume-feedback';

const TEXT = 'Trần Thị Lan – Backend\nTham gia phát triển hệ thống thanh toán.\nTối ưu truy vấn giúp API nhanh hơn.';

function review(over: Partial<ResumeReview> = {}): ResumeReview {
  return {
    id: 'v1',
    jdText: null,
    createdAt: '2026-12-16T02:00:00.000Z',
    summary: 'CV rõ ràng, nên thêm số liệu.',
    items: [
      { category: 'VAGUE', quote: 'Tham gia phát triển hệ thống thanh toán.', problem: 'Chưa rõ bạn làm gì.', suggestion: 'Nêu phần bạn tự làm.' },
      { category: 'MISSING_METRIC', quote: 'API nhanh hơn', problem: 'Thiếu số liệu.', suggestion: 'Giảm [X%] thời gian phản hồi.' },
    ],
    ...over,
  };
}

const list = (items: ResumeReview[], remaining = 1): ResumeReviewList => ({
  items,
  quota: { limit: 2, usedToday: 2 - remaining, remaining },
});

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(resumeApi, 'get').mockResolvedValue(detail({ text: TEXT }));
  Element.prototype.scrollIntoView = vi.fn();
});

describe('ResumeFeedback (/cv/[id]/gop-y, FR-40 màn 18)', () => {
  it('chưa có góp ý: báo trống, hiện lượt còn lại; không có điểm số', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([], 2));
    render(<ResumeFeedback token="tok" id="r1" />);
    expect(await screen.findByText(/Chưa có góp ý nào/)).toBeInTheDocument();
    expect(screen.getByText('Còn 2/2 lượt góp ý hôm nay')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Góp ý CV' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\/100|điểm/i);
  });

  it('có góp ý cũ: hiện lần mới nhất, đếm theo loại, tô câu trong CV, bấm "Xem trong CV" thì cuộn tới câu', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review()]));
    render(<ResumeFeedback token="tok" id="r1" />);
    expect(await screen.findByText('CV rõ ràng, nên thêm số liệu.')).toBeInTheDocument();
    expect(screen.getByText('Câu mơ hồ (1)')).toBeInTheDocument();
    expect(screen.getByText('Thiếu số liệu (1)')).toBeInTheDocument();
    const cv = screen.getByRole('region', { name: 'Chữ trong CV' });
    const marks = cv.querySelectorAll('mark');
    expect([...marks].map((m) => m.textContent)).toEqual(['Tham gia phát triển hệ thống thanh toán.', 'API nhanh hơn']);
    const cards = screen.getAllByRole('article');
    expect(within(cards[1]).getByText('Giảm [X%] thời gian phản hồi.')).toBeInTheDocument();
    await userEvent.click(within(cards[1]).getByRole('button', { name: 'Xem trong CV' }));
    expect(marks[1].scrollIntoView).toHaveBeenCalled();
  });

  it('dán JD rồi bấm Góp ý CV → gửi JD, hiện kết quả mới, giảm lượt', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([], 2));
    const fresh = review({
      id: 'v2',
      jdText: 'Cần Docker',
      items: [{ category: 'JD_MISMATCH', quote: 'Tối ưu truy vấn', problem: 'JD cần Docker.', suggestion: 'Thêm Docker nếu có.' }],
    });
    const create = vi.spyOn(resumeApi, 'createReview').mockResolvedValue(fresh);
    render(<ResumeFeedback token="tok" id="r1" />);
    await userEvent.type(await screen.findByLabelText('Dán JD (không bắt buộc)'), 'Cần Docker');
    await userEvent.click(screen.getByRole('button', { name: 'Góp ý CV' }));
    expect(create).toHaveBeenCalledWith('tok', 'r1', 'Cần Docker');
    expect(await screen.findByText('Không khớp JD (1)')).toBeInTheDocument();
    expect(screen.getByText('Còn 1/2 lượt góp ý hôm nay')).toBeInTheDocument();
  });

  it('chọn "Lần góp ý" để xem lần trước', async () => {
    const old = review({ id: 'v0', createdAt: '2026-12-15T02:00:00.000Z', summary: 'Lần trước.' });
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review(), old]));
    render(<ResumeFeedback token="tok" id="r1" />);
    await userEvent.selectOptions(await screen.findByLabelText('Lần góp ý'), 'v0');
    expect(screen.getByText('Lần trước.')).toBeInTheDocument();
  });

  it('hết lượt (429): báo lỗi, giữ kết quả cũ; hết lượt thì nút bị khóa', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review()], 1));
    vi.spyOn(resumeApi, 'createReview').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 2 lượt góp ý CV hôm nay. Quay lại sau 0h nhé.']));
    render(<ResumeFeedback token="tok" id="r1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Góp ý CV' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('hết 2 lượt góp ý CV');
    expect(screen.getByText('CV rõ ràng, nên thêm số liệu.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Góp ý CV' })).toBeDisabled();
  });

  it('không tải được CV → báo lỗi', async () => {
    vi.spyOn(resumeApi, 'get').mockRejectedValue(new ApiError(404, ['Không tìm thấy CV.']));
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([]));
    render(<ResumeFeedback token="tok" id="r1" />);
    expect(await screen.findByText('Không tìm thấy CV.')).toBeInTheDocument();
  });
});

describe('ResumeFeedback: JD đã lưu (specs/cv-day-du, GĐ 1)', () => {
  it('mở từ "Đối chiếu CV": JD được chọn sẵn và gửi khi góp ý; đổi sang JD khác được', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([], 2));
    vi.spyOn(savedJobApi, 'list').mockResolvedValue([savedJob(), savedJob({ id: 'j2', title: 'Fullstack', company: null, jdText: 'Cần React.' })]);
    const create = vi.spyOn(resumeApi, 'createReview').mockResolvedValue(review({ jdText: 'Cần React.' }));
    render(<ResumeFeedback token="tok" id="r1" jobId="j1" />);
    const pick = await screen.findByRole('combobox', { name: 'Chọn JD đã lưu' });
    expect(pick).toHaveValue('j1');
    expect(screen.getByLabelText('Dán JD (không bắt buộc)')).toHaveValue('Cần Go, Kafka, Redis.');
    await userEvent.selectOptions(pick, 'j2');
    await userEvent.click(screen.getByRole('button', { name: 'Góp ý CV' }));
    expect(create).toHaveBeenCalledWith('tok', 'r1', 'Cần React.');
  });
});
