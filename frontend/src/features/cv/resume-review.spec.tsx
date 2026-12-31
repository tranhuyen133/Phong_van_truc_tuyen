import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, resumeApi } from '@/lib/api';
import { detail } from './fixtures';
import { ResumeReview } from './resume-review';

beforeEach(() => vi.restoreAllMocks());

describe('ResumeReview (/cv/[id], FR-38 màn 19)', () => {
  it('hiện chữ CV đã ẩn liên hệ (chỉ đọc) và các ô phần AI tách', async () => {
    vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
    render(<ResumeReview token="tok" id="r1" />);
    const raw = await screen.findByRole('region', { name: 'Chữ trong CV' });
    expect(raw).toHaveTextContent('Điện thoại: [đã ẩn]');
    expect(screen.getByLabelText('Tên CV')).toHaveValue('CV Backend');
    expect(screen.getByLabelText('Tóm tắt')).toHaveValue('Backend fresher, 6 tháng thực tập.');
    expect(screen.getByLabelText('Kinh nghiệm 2')).toHaveValue('Gia sư Toán');
    expect(screen.getByLabelText('Kỹ năng 1')).toHaveValue('TypeScript');
    expect(screen.getByText('Chưa kiểm tra')).toBeInTheDocument();
  });

  it('sửa, thêm, xóa dòng rồi Lưu → gửi phần đã sửa (bỏ dòng trống), báo đã lưu', async () => {
    vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
    const save = vi
      .spyOn(resumeApi, 'save')
      .mockImplementation(async (_t, _id, input) => detail({ ...input, confirmedAt: '2026-12-16T01:00:00.000Z' }));
    render(<ResumeReview token="tok" id="r1" />);
    const skill = await screen.findByLabelText('Kỹ năng 2');
    await userEvent.clear(skill);
    await userEvent.type(skill, 'Go');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm kỹ năng' }));
    await userEvent.type(screen.getByLabelText('Kỹ năng 3'), 'Redis');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm dự án' }));
    await userEvent.click(screen.getByRole('button', { name: 'Xóa Kinh nghiệm 2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu CV' }));

    expect(save).toHaveBeenCalledWith('tok', 'r1', {
      title: 'CV Backend',
      extracted: {
        // CV lưu trước khi có 3 ô mới: gửi kèm 3 ô rỗng.
        fullName: '',
        targetRole: '',
        summary: 'Backend fresher, 6 tháng thực tập.',
        experience: ['Thực tập Node.js 6 tháng'],
        projects: ['API đặt hàng'],
        skills: ['TypeScript', 'Go', 'Redis'],
        education: ['ĐH Bách khoa'],
        languages: [],
      },
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu CV');
    expect(screen.getByText('Đã lưu')).toBeInTheDocument();
  });

  it('họ tên, vị trí ứng tuyển, ngoại ngữ (specs/tai-cv, "Sửa lỗi tách CV 2 cột"): hiện, sửa được, gửi khi lưu', async () => {
    const base = detail();
    vi.spyOn(resumeApi, 'get').mockResolvedValue(
      detail({
        extracted: { ...base.extracted, fullName: 'Trần Thị Mẫu', targetRole: 'Fresher Tester', languages: ['Tiếng Anh: cơ bản'] },
      }),
    );
    const save = vi.spyOn(resumeApi, 'save').mockImplementation(async (_t, _id, input) => detail(input));
    render(<ResumeReview token="tok" id="r1" />);
    expect(await screen.findByLabelText('Họ tên')).toHaveValue('Trần Thị Mẫu');
    expect(screen.getByLabelText('Vị trí ứng tuyển')).toHaveValue('Fresher Tester');
    expect(screen.getByLabelText('Ngoại ngữ 1')).toHaveValue('Tiếng Anh: cơ bản');
    await userEvent.clear(screen.getByLabelText('Vị trí ứng tuyển'));
    await userEvent.type(screen.getByLabelText('Vị trí ứng tuyển'), 'Business Analyst');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm ngoại ngữ' }));
    await userEvent.type(screen.getByLabelText('Ngoại ngữ 2'), 'Tiếng Nhật: N4');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu CV' }));
    expect(save).toHaveBeenCalledWith(
      'tok',
      'r1',
      expect.objectContaining({
        extracted: expect.objectContaining({
          fullName: 'Trần Thị Mẫu',
          targetRole: 'Business Analyst',
          languages: ['Tiếng Anh: cơ bản', 'Tiếng Nhật: N4'],
        }),
      }),
    );
  });

  it('CV lưu trước đây (chưa có 3 ô mới): ô Họ tên, Vị trí trống; Ngoại ngữ báo chưa thấy', async () => {
    vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
    render(<ResumeReview token="tok" id="r1" />);
    expect(await screen.findByLabelText('Họ tên')).toHaveValue('');
    expect(screen.getByLabelText('Vị trí ứng tuyển')).toHaveValue('');
    const lang = screen.getByRole('group', { name: 'Ngoại ngữ' });
    expect(within(lang).getByText('AI không thấy mục này trong CV.')).toBeInTheDocument();
  });

  it('FR-40: có link "Góp ý CV" tới /cv/[id]/gop-y', async () => {
    vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
    render(<ResumeReview token="tok" id="r1" />);
    expect(await screen.findByRole('link', { name: 'Góp ý CV' })).toHaveAttribute('href', '/cv/r1/gop-y');
  });

  it('tên CV rỗng: báo lỗi, không gọi API', async () => {
    vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
    const save = vi.spyOn(resumeApi, 'save');
    render(<ResumeReview token="tok" id="r1" />);
    await userEvent.clear(await screen.findByLabelText('Tên CV'));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu CV' }));
    expect(await screen.findByText('Nhập tên CV.')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it('lưu lỗi 400: hiện câu của server', async () => {
    vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
    vi.spyOn(resumeApi, 'save').mockRejectedValue(new ApiError(400, ['Nội dung CV không hợp lệ.']));
    render(<ResumeReview token="tok" id="r1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Lưu CV' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nội dung CV không hợp lệ.');
  });

  it('không tìm thấy (404): báo lỗi và link quay lại /cv', async () => {
    vi.spyOn(resumeApi, 'get').mockRejectedValue(new ApiError(404, ['Không tìm thấy CV.']));
    render(<ResumeReview token="tok" id="x" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Không tìm thấy CV.');
    expect(screen.getByRole('link', { name: /CV của tôi/ })).toHaveAttribute('href', '/cv');
  });

  it('mỗi mục có nút thêm; ô dòng có nút xóa riêng', async () => {
    vi.spyOn(resumeApi, 'get').mockResolvedValue(detail());
    render(<ResumeReview token="tok" id="r1" />);
    const exp = await screen.findByRole('group', { name: 'Kinh nghiệm' });
    expect(within(exp).getAllByRole('button', { name: /^Xóa Kinh nghiệm/ })).toHaveLength(2);
    for (const name of ['Thêm kinh nghiệm', 'Thêm dự án', 'Thêm kỹ năng', 'Thêm học vấn']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});
