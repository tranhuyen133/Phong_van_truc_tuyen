import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
    scores: null,
    jobMatch: null,
    ...over,
  };
}

const SCORES: ResumeReview['scores'] = {
  overall: 2.8,
  criteria: [
    { key: 'STRUCTURE', score: 3, reason: 'Các mục rõ ràng.' },
    { key: 'EXPERIENCE', score: 2, reason: 'Chưa nói rõ kết quả.' },
    { key: 'SKILLS', score: 3, reason: 'Kỹ năng cụ thể.' },
    { key: 'SPELLING', score: 2, reason: 'Sai tên PostgreSQL.' },
    { key: 'MACHINE', score: 4, reason: 'Đủ các mục chính.' },
  ],
};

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
  it('chưa có góp ý: báo trống, hiện lượt còn lại; không có điểm nào', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([], 2));
    render(<ResumeFeedback token="tok" id="r1" />);
    expect(await screen.findByText(/Chưa có lần chấm nào/)).toBeInTheDocument();
    expect(screen.getByText(/Còn 2\/2 lượt chấm hôm nay/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chấm CV' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Điểm CV' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/\/100/);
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

  it('dán JD rồi bấm Chấm CV → gửi JD, hiện kết quả mới, giảm lượt', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([], 2));
    const fresh = review({
      id: 'v2',
      jdText: 'Cần Docker',
      items: [{ category: 'JD_MISMATCH', quote: 'Tối ưu truy vấn', problem: 'JD cần Docker.', suggestion: 'Thêm Docker nếu có.' }],
    });
    const create = vi.spyOn(resumeApi, 'createReview').mockResolvedValue(fresh);
    render(<ResumeFeedback token="tok" id="r1" />);
    await userEvent.type(await screen.findByLabelText('Dán JD (không bắt buộc)'), 'Cần Docker');
    await userEvent.click(screen.getByRole('button', { name: 'Chấm CV' }));
    expect(create).toHaveBeenCalledWith('tok', 'r1', 'Cần Docker');
    expect(await screen.findByText('Không khớp JD (1)')).toBeInTheDocument();
    expect(screen.getByText(/Còn 1\/2 lượt chấm hôm nay/)).toBeInTheDocument();
  });

  it('chọn "Lần chấm" để xem lần trước', async () => {
    const old = review({ id: 'v0', createdAt: '2026-12-15T02:00:00.000Z', summary: 'Lần trước.' });
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review(), old]));
    render(<ResumeFeedback token="tok" id="r1" />);
    await userEvent.selectOptions(await screen.findByLabelText('Lần chấm'), 'v0');
    expect(screen.getByText('Lần trước.')).toBeInTheDocument();
  });

  it('hết lượt (429): báo lỗi, giữ kết quả cũ; hết lượt thì nút bị khóa', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review()], 1));
    vi.spyOn(resumeApi, 'createReview').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 2 lượt góp ý CV hôm nay. Quay lại sau 0h nhé.']));
    render(<ResumeFeedback token="tok" id="r1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Chấm lại' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('hết 2 lượt góp ý CV');
    expect(screen.getByText('CV rõ ràng, nên thêm số liệu.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chấm lại' })).toBeDisabled();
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
    await userEvent.click(screen.getByRole('button', { name: 'Chấm CV' }));
    expect(create).toHaveBeenCalledWith('tok', 'r1', 'Cần React.');
  });
});

describe('ResumeFeedback: điểm và so khớp JD (specs/cv-day-du, GĐ 2)', () => {
  it('hiện điểm tổng, 5 tiêu chí kèm lý do, và nói rõ không phải điểm của phần mềm tuyển dụng', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review({ scores: SCORES })]));
    render(<ResumeFeedback token="tok" id="r1" />);
    const box = await screen.findByRole('region', { name: 'Điểm CV' });
    expect(within(box).getByText('2,8')).toBeInTheDocument();
    const rows = within(box).getAllByRole('listitem');
    expect(rows.map((r) => within(r).getByRole('heading').textContent)).toEqual([
      'Cấu trúc',
      'Kinh nghiệm',
      'Kỹ năng',
      'Chính tả',
      'Dễ đọc bằng máy',
    ]);
    expect(rows[1]).toHaveTextContent('2/4');
    expect(rows[1]).toHaveTextContent('Chưa nói rõ kết quả.');
    expect(box).toHaveTextContent(/không phải điểm của phần mềm tuyển dụng/i);
    expect(box.textContent).not.toMatch(/\/100|%/);
  });

  it('lần góp ý cũ: "Chưa có điểm", góp ý vẫn xem được', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review()]));
    render(<ResumeFeedback token="tok" id="r1" />);
    expect(await screen.findByText(/Chưa có điểm/)).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
  });

  it('so khớp JD: "Đạt x/y yêu cầu", kỹ năng thiếu, từ khóa nên thêm, lời nhắc chỉ thêm nếu biết', async () => {
    const jobMatch = { matched: ['Go', 'PostgreSQL'], missing: ['Redis'], keywords: ['gRPC'] };
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review({ scores: SCORES, jobMatch, jdText: 'Cần Go' })]));
    render(<ResumeFeedback token="tok" id="r1" />);
    const box = await screen.findByRole('region', { name: 'So khớp với JD' });
    expect(within(box).getByText('Đạt 2/3 yêu cầu')).toBeInTheDocument();
    expect(within(within(box).getByRole('list', { name: 'Kỹ năng còn thiếu trong CV' })).getByText('Redis')).toBeInTheDocument();
    expect(within(within(box).getByRole('list', { name: 'Từ khóa nên thêm' })).getByText('gRPC')).toBeInTheDocument();
    expect(box).toHaveTextContent(/chỉ thêm nếu bạn thật sự biết/i);
  });

  it('JD không rút được yêu cầu nào: nói rõ, không hiện "0/0"', async () => {
    const jobMatch = { matched: [], missing: [], keywords: [] };
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review({ scores: SCORES, jobMatch, jdText: 'abc' })]));
    render(<ResumeFeedback token="tok" id="r1" />);
    const box = await screen.findByRole('region', { name: 'So khớp với JD' });
    expect(box).toHaveTextContent(/không tìm thấy yêu cầu/i);
    expect(box).not.toHaveTextContent('0/0');
  });

  it('rê chuột, focus hoặc chạm vào câu tô màu thì hiện góp ý; Esc hoặc rời đi thì ẩn', async () => {
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review()]));
    render(<ResumeFeedback token="tok" id="r1" />);
    await screen.findByText('CV rõ ràng, nên thêm số liệu.');
    const marks = screen.getByRole('region', { name: 'Chữ trong CV' }).querySelectorAll('mark');
    await userEvent.hover(marks[1]);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Giảm [X%] thời gian phản hồi.');
    expect(marks[1]).toHaveAccessibleDescription(/Thiếu số liệu/);
    await userEvent.unhover(marks[1]);
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    fireEvent.focus(marks[0]);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Chưa rõ bạn làm gì.');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    await userEvent.click(marks[0]);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });
});

describe('ResumeFeedback: hai góp ý cùng một câu', () => {
  it('khung góp ý hiện cả hai; "Xem trong CV" của góp ý thứ hai vẫn tới câu đó', async () => {
    const [first] = review().items;
    const second = { ...first, category: 'JD_MISMATCH' as const, problem: 'JD cần Docker.', suggestion: 'Thêm Docker nếu đã dùng.' };
    vi.spyOn(resumeApi, 'reviews').mockResolvedValue(list([review({ items: [first, second] })]));
    render(<ResumeFeedback token="tok" id="r1" />);
    const buttons = await screen.findAllByRole('button', { name: /Xem trong CV/ });
    const marks = screen.getByRole('region', { name: 'Chữ trong CV' }).querySelectorAll('mark');
    expect(marks).toHaveLength(1);
    await userEvent.click(buttons[1]);
    expect(marks[0]).toHaveFocus();
    expect(screen.getByRole('tooltip')).toHaveTextContent(first.problem);
    expect(screen.getByRole('tooltip')).toHaveTextContent('JD cần Docker.');
  });
});
