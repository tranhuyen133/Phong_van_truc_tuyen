import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resumeApi, type ResumeDetails } from '@/lib/api';
import { router } from '@/test/mocks';
import { detail, details } from './fixtures';
import { ResumeReview } from './resume-review';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useParams: () => ({ id: 'r1' }), usePathname: () => '/cv/r1' };
});

beforeEach(() => {
  vi.restoreAllMocks();
  router.push.mockReset();
});

const contact = { email: 'lan@vidu.test', phone: '0900 000 001', location: '', link: '' };
function open(over: Partial<ResumeDetails> = {}, rest: Parameters<typeof detail>[0] = {}) {
  vi.spyOn(resumeApi, 'get').mockResolvedValue(detail({ details: details(over), ...rest }));
  const save = vi
    .spyOn(resumeApi, 'save')
    .mockImplementation(async (_t, _id, input) => detail({ ...rest, details: input.details, contact: input.contact, confirmedAt: 'x' }));
  render(<ResumeReview token="tok" id="r1" />);
  return save;
}
const group = (name: string | RegExp) => screen.findByRole('group', { name });
const saveBtn = () => screen.getByRole('button', { name: 'Lưu' });

describe('ResumeReview (/cv/[id], FR-38; specs/cv-day-du, GĐ 1)', () => {
  it('hiện chữ CV bên trái và các ô có cấu trúc bên phải', async () => {
    open();
    expect(await screen.findByRole('region', { name: 'Chữ trong CV' })).toHaveTextContent('Điện thoại: [đã ẩn]');
    const job = await group('Công việc 1');
    expect(within(job).getByLabelText('Công ty')).toHaveValue('ABC');
    expect(within(job).getByLabelText('Vị trí')).toHaveValue('Thực tập Node.js');
    expect(within(job).getByLabelText('Thời gian')).toHaveValue('6 tháng');
    expect(within(job).getByLabelText(/^Mô tả và thành tích/)).toHaveValue('Viết API\nViết test');
    expect(within(await group('Trường 1')).getByLabelText('GPA')).toHaveValue('3.4/4');
    expect(within(await group('Dự án 1')).getByLabelText('Công nghệ')).toHaveValue('NestJS');
    expect(within(await group('Chứng chỉ 1')).getByLabelText('Tên chứng chỉ')).toHaveValue('TOEIC 820');
    expect(screen.getByText('Chưa kiểm tra')).toBeInTheDocument();
  });

  it('thẻ liên hệ: họ tên, email, điện thoại, địa điểm, link; nói rõ không gửi AI; gửi khi lưu', async () => {
    const save = open();
    const card = await screen.findByRole('region', { name: 'Thông tin liên hệ' });
    expect(within(card).getByLabelText('Họ tên')).toHaveValue('Trần Thị Lan');
    expect(within(card).getByLabelText('Email')).toHaveValue('lan@vidu.test');
    expect(within(card).getByLabelText('Số điện thoại')).toHaveValue('0900 000 001');
    expect(card).toHaveTextContent(/không gửi.*AI/);
    await userEvent.type(within(card).getByLabelText('Địa điểm'), 'Hà Nội');
    await userEvent.type(within(card).getByLabelText('GitHub / LinkedIn'), 'github.com/lan');
    await userEvent.click(saveBtn());
    expect(save).toHaveBeenCalledWith('tok', 'r1', expect.objectContaining({ contact: { ...contact, location: 'Hà Nội', link: 'github.com/lan' } }));
  });

  it('sửa, thêm, xóa rồi Lưu → gửi phần đã sửa (bỏ mục trống, dòng trống, dấu gạch đầu dòng), báo đã lưu', async () => {
    const save = open();
    const job = await group('Công việc 1');
    const bullets = within(job).getByLabelText(/^Mô tả và thành tích/);
    await userEvent.clear(bullets);
    await userEvent.type(bullets, '• Viết API thanh toán{enter}{enter}- Viết test');
    await userEvent.click(within(await group('Công việc 2')).getByRole('button', { name: 'Xóa Công việc 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Thêm công việc' }));
    await userEvent.click(screen.getByRole('button', { name: 'Thêm dự án' }));
    await userEvent.type(within(await group('Dự án 2')).getByLabelText('Tên dự án'), 'Đặt vé');
    await userEvent.click(saveBtn());

    const sent = save.mock.calls[0][2];
    expect(sent.title).toBe('CV Backend');
    expect(sent.details).toEqual(
      details({
        experience: [{ company: 'ABC', role: 'Thực tập Node.js', period: '6 tháng', bullets: ['Viết API thanh toán', 'Viết test'], check: null }],
        projects: [...details().projects, { name: 'Đặt vé', tech: '', result: '', check: null }],
      }),
    );
    expect(await screen.findByText('Đã lưu CV.')).toBeInTheDocument();
    expect(screen.getByText('Đã lưu')).toBeInTheDocument();
  });

  it('kỹ năng, ngoại ngữ dạng nhãn: thêm bằng Enter hoặc nút, tách theo dấu phẩy, không trùng, xóa được', async () => {
    const save = open();
    const skills = await group('Kỹ năng');
    const input = within(skills).getByLabelText('Thêm kỹ năng');
    await userEvent.type(input, 'Redis, docker, Go{enter}');
    expect(save).not.toHaveBeenCalled();
    expect(within(skills).getAllByRole('listitem').map((x) => x.textContent)).toEqual(['TypeScript', 'Docker', 'Redis', 'Go'].map((s) => expect.stringContaining(s)));
    await userEvent.click(within(skills).getByRole('button', { name: 'Xóa TypeScript' }));
    const lang = await group('Ngoại ngữ');
    // Gõ dở rồi bấm Lưu luôn: không được mất chữ.
    await userEvent.type(within(lang).getByLabelText('Thêm ngoại ngữ'), 'Tiếng Nhật N4');
    await userEvent.click(saveBtn());
    expect(save.mock.calls[0][2].details).toMatchObject({ skills: ['Docker', 'Redis', 'Go'], languages: ['Tiếng Anh', 'Tiếng Nhật N4'] });
  });

  it('mục AI không chắc: đếm ở đầu trang, tô vàng câu gốc; "Xác nhận đúng" thì hết cả hai bên', async () => {
    const save = open();
    expect(await screen.findByText('2 mục cần kiểm tra lại')).toBeInTheDocument();
    const text = screen.getByRole('region', { name: 'Chữ trong CV' });
    const marks = () => [...text.querySelectorAll('mark')].map((m) => m.textContent);
    expect(marks()).toEqual(['TechCorp – Junior 07/22? – 02/24', 'TOEIC 820']);
    const job = await group('Công việc 2');
    expect(job).toHaveTextContent('Kiểm tra lại giúp mình');
    expect(job).toHaveTextContent('Mốc thời gian không rõ');
    await userEvent.click(within(job).getByRole('button', { name: 'Xác nhận đúng Công việc 2' }));
    expect(job).not.toHaveTextContent('Kiểm tra lại giúp mình');
    expect(marks()).toEqual(['TOEIC 820']);
    expect(screen.getByText('1 mục cần kiểm tra lại')).toBeInTheDocument();
    // Chưa xác nhận hết vẫn lưu được, dấu còn lại được giữ.
    await userEvent.click(saveBtn());
    expect(save.mock.calls[0][2].details?.experience[1].check).toBeNull();
    expect(save.mock.calls[0][2].details?.certificates[0].check).toEqual({ reason: 'Chưa thấy năm cấp', quote: 'TOEIC 820' });
  });

  it('phóng to, thu nhỏ chữ CV trong khoảng 75–200%', async () => {
    open();
    const text = await screen.findByRole('region', { name: 'Chữ trong CV' });
    expect(within(text).getByText('100%')).toBeInTheDocument();
    await userEvent.click(within(text).getByRole('button', { name: 'Phóng to' }));
    expect(within(text).getByText('125%')).toBeInTheDocument();
    await userEvent.click(within(text).getByRole('button', { name: 'Thu nhỏ' }));
    await userEvent.click(within(text).getByRole('button', { name: 'Thu nhỏ' }));
    expect(within(text).getByText('75%')).toBeInTheDocument();
    expect(within(text).getByRole('button', { name: 'Thu nhỏ' })).toBeDisabled();
  });

  it('"Lưu và chấm điểm": lưu xong sang trang chấm, kèm JD đang gắn; lưu lỗi thì ở lại', async () => {
    const save = open({}, { savedJob: { id: 'j1', title: 'Go', company: null } });
    save.mockRejectedValueOnce(new ApiError(400, ['Nội dung CV không hợp lệ.']));
    const btn = await screen.findByRole('button', { name: 'Lưu và chấm điểm' });
    await userEvent.click(btn);
    expect(await screen.findByRole('alert')).toHaveTextContent('Nội dung CV không hợp lệ.');
    expect(router.push).not.toHaveBeenCalled();
    await userEvent.click(btn);
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/cv/r1/gop-y?jd=j1'));
  });

  it('CV không có mục nào: mỗi mục nói AI không thấy, vẫn thêm được', async () => {
    open({ experience: [], projects: [], education: [], certificates: [], skills: [], languages: [] });
    expect(await screen.findAllByText('AI không thấy mục này trong CV.')).toHaveLength(6);
    for (const name of ['Thêm công việc', 'Thêm dự án', 'Thêm trường', 'Thêm chứng chỉ']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.queryByText(/cần kiểm tra lại/)).not.toBeInTheDocument();
  });

  it('FR-40: có link "Góp ý CV" tới /cv/[id]/gop-y', async () => {
    open();
    expect(await screen.findByRole('link', { name: 'Góp ý CV' })).toHaveAttribute('href', '/cv/r1/gop-y');
  });

  it('tên CV rỗng: báo lỗi, không gọi API', async () => {
    const save = open();
    await userEvent.clear(await screen.findByLabelText('Tên CV'));
    await userEvent.click(saveBtn());
    expect(await screen.findByText('Nhập tên CV.')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it('không tìm thấy (404): báo lỗi và link quay lại /cv', async () => {
    vi.spyOn(resumeApi, 'get').mockRejectedValue(new ApiError(404, ['Không tìm thấy CV.']));
    render(<ResumeReview token="tok" id="x" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy CV.');
    expect(screen.getByRole('link', { name: /CV của tôi/ })).toHaveAttribute('href', '/cv');
  });
});
