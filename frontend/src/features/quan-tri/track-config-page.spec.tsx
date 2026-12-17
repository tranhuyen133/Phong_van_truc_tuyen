import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, ApiError, type AdminCriterion, type AdminTrack } from '@/lib/api';
import { TrackEditView, TrackListView } from './track-config-page';

function crit(i: number, over: Partial<AdminCriterion> = {}): AdminCriterion {
  return {
    id: `c${i}`,
    key: `k${i}`,
    nameVi: `Tiêu chí ${i}`,
    nameEn: `Criterion ${i}`,
    description: `Mô tả ${i}`,
    appliesTo: 'VERBAL',
    sortOrder: i,
    active: true,
    ...over,
  };
}

function track(over: Partial<AdminTrack> = {}): AdminTrack {
  return {
    id: 't1',
    industry: 'it',
    slug: 'backend',
    nameVi: 'Lập trình viên Backend',
    nameEn: 'Backend Developer',
    levels: ['intern', 'fresher'],
    active: true,
    interviewerBrief: null,
    sessionCount: 12,
    criteria: [crit(1), crit(2), crit(3), crit(4, { appliesTo: 'CODE' })],
    ...over,
  };
}

beforeEach(() => vi.restoreAllMocks());

describe('TrackListView (/quan-tri/cau-hinh, FR-21)', () => {
  it('bảng vị trí: ngành, tên, cấp độ, số tiêu chí, số buổi, trạng thái; liên kết sửa', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([track(), track({ id: 't2', slug: 'ke-toan', nameVi: 'Kế toán', active: false, sessionCount: 0, criteria: [] })]);
    render(<TrackListView token="tok" onOpen={() => {}} />);
    const table = await screen.findByRole('table', { name: 'Vị trí luyện tập' });
    const row = within(table).getByText('Lập trình viên Backend').closest('tr')!;
    expect(within(row).getByText('Intern, Fresher')).toBeInTheDocument();
    expect(within(row).getByText('3 hỏi đáp · 1 vòng code')).toBeInTheDocument();
    expect(within(row).getByText('12')).toBeInTheDocument();
    expect(within(row).getByText('Đang bật')).toBeInTheDocument();
    expect(within(table).getByText('Đang tắt')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Sửa Lập trình viên Backend' })).toHaveAttribute('href', '/quan-tri/cau-hinh/t1');
  });

  it('thêm vị trí: gửi đúng dữ liệu rồi mở trang sửa; trùng mã → hiện thông báo 409 của server', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([]);
    const create = vi
      .spyOn(adminApi, 'createTrack')
      .mockRejectedValueOnce(new ApiError(409, ['Ngành này đã có vị trí cùng mã.']))
      .mockResolvedValueOnce(track({ id: 'new', active: false, criteria: [] }));
    const onOpen = vi.fn();
    render(<TrackListView token="tok" onOpen={onOpen} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm vị trí' }));
    await userEvent.type(screen.getByLabelText('Ngành'), 'tai-chinh');
    await userEvent.type(screen.getByLabelText('Mã vị trí'), 'ke-toan');
    await userEvent.type(screen.getByLabelText('Tên tiếng Việt'), 'Kế toán');
    await userEvent.type(screen.getByLabelText('Tên tiếng Anh'), 'Accountant');
    await userEvent.click(screen.getByLabelText('Fresher'));
    await userEvent.click(screen.getByRole('button', { name: 'Tạo vị trí' }));
    expect(await screen.findByText('Ngành này đã có vị trí cùng mã.')).toBeInTheDocument();
    expect(create).toHaveBeenCalledWith('tok', {
      industry: 'tai-chinh',
      slug: 'ke-toan',
      nameVi: 'Kế toán',
      nameEn: 'Accountant',
      levels: ['fresher'],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Tạo vị trí' }));
    await vi.waitFor(() => expect(onOpen).toHaveBeenCalledWith('new'));
  });

  it('chưa chọn cấp độ → báo lỗi, không gọi API', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([]);
    const create = vi.spyOn(adminApi, 'createTrack');
    render(<TrackListView token="tok" onOpen={() => {}} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm vị trí' }));
    await userEvent.type(screen.getByLabelText('Ngành'), 'it');
    await userEvent.type(screen.getByLabelText('Mã vị trí'), 'qa');
    await userEvent.type(screen.getByLabelText('Tên tiếng Việt'), 'Kiểm thử');
    await userEvent.type(screen.getByLabelText('Tên tiếng Anh'), 'QA');
    await userEvent.click(screen.getByRole('button', { name: 'Tạo vị trí' }));
    expect(await screen.findByText('Chọn ít nhất một cấp độ.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});

describe('TrackEditView (/quan-tri/cau-hinh/[id], FR-21)', () => {
  it('vị trí tắt, < 3 tiêu chí: nút "Bật vị trí" bị khóa kèm lý do', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([track({ active: false, criteria: [crit(1), crit(2)] })]);
    render(<TrackEditView token="tok" trackId="t1" />);
    expect(await screen.findByRole('button', { name: 'Bật vị trí' })).toBeDisabled();
    expect(screen.getByText('Cần ít nhất 3 tiêu chí hỏi đáp đang bật (hiện có 2).')).toBeInTheDocument();
  });

  it('tắt tiêu chí bị chặn 400 → hiện đúng thông báo server', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([track()]);
    vi.spyOn(adminApi, 'updateCriterion').mockRejectedValue(
      new ApiError(400, ['Vị trí đang bật cần ít nhất 3 tiêu chí hỏi đáp; tắt vị trí trước.']),
    );
    render(<TrackEditView token="tok" trackId="t1" />);
    const item = (await screen.findByText('Tiêu chí 1')).closest('li')!;
    await userEvent.click(within(item).getByRole('button', { name: 'Tắt Tiêu chí 1' }));
    expect(await screen.findByText('Vị trí đang bật cần ít nhất 3 tiêu chí hỏi đáp; tắt vị trí trước.')).toBeInTheDocument();
  });

  it('đổi thứ tự: nút lên gửi đủ danh sách id theo thứ tự mới', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([track()]);
    const reorder = vi.spyOn(adminApi, 'reorderCriteria').mockResolvedValue(track());
    render(<TrackEditView token="tok" trackId="t1" />);
    const item = (await screen.findByText('Tiêu chí 2')).closest('li')!;
    await userEvent.click(within(item).getByRole('button', { name: 'Đưa Tiêu chí 2 lên' }));
    expect(reorder).toHaveBeenCalledWith('tok', 't1', ['c2', 'c1', 'c3', 'c4']);
    expect(within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Đưa Tiêu chí 1 lên' })).toBeDisabled();
  });

  it('đổi thứ tự bị server từ chối → trả lại thứ tự cũ và hiện lỗi', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([track()]);
    vi.spyOn(adminApi, 'reorderCriteria').mockRejectedValue(new ApiError(400, ['Danh sách phải có đủ mọi tiêu chí của vị trí, mỗi tiêu chí một lần.']));
    render(<TrackEditView token="tok" trackId="t1" />);
    const item = (await screen.findByText('Tiêu chí 2')).closest('li')!;
    await userEvent.click(within(item).getByRole('button', { name: 'Đưa Tiêu chí 2 lên' }));
    expect(await screen.findByText('Danh sách phải có đủ mọi tiêu chí của vị trí, mỗi tiêu chí một lần.')).toBeInTheDocument();
    expect(within(screen.getAllByRole('listitem')[0]).getByText('Tiêu chí 1')).toBeInTheDocument();
  });

  it('sửa tiêu chí tại chỗ và thêm tiêu chí: gửi đúng dữ liệu (không gửi key, appliesTo khi sửa)', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([track()]);
    const update = vi.spyOn(adminApi, 'updateCriterion').mockResolvedValue(crit(1, { nameVi: 'Giải quyết vấn đề' }));
    const add = vi.spyOn(adminApi, 'createCriterion').mockResolvedValue(crit(5, { key: 'teamwork', nameVi: 'Làm việc nhóm' }));
    render(<TrackEditView token="tok" trackId="t1" />);
    const item = (await screen.findByText('Tiêu chí 1')).closest('li')!;
    await userEvent.click(within(item).getByRole('button', { name: 'Sửa Tiêu chí 1' }));
    const name = within(item).getByLabelText('Tên tiếng Việt');
    await userEvent.clear(name);
    await userEvent.type(name, 'Giải quyết vấn đề');
    await userEvent.click(within(item).getByRole('button', { name: 'Lưu tiêu chí' }));
    expect(update).toHaveBeenCalledWith('tok', 't1', 'c1', { nameVi: 'Giải quyết vấn đề', nameEn: 'Criterion 1', description: 'Mô tả 1' });
    expect(await screen.findByText('Giải quyết vấn đề')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Thêm tiêu chí' }));
    const form = screen.getByRole('form', { name: 'Thêm tiêu chí' });
    await userEvent.type(within(form).getByLabelText('Mã tiêu chí'), 'teamwork');
    await userEvent.type(within(form).getByLabelText('Tên tiếng Việt'), 'Làm việc nhóm');
    await userEvent.type(within(form).getByLabelText('Tên tiếng Anh'), 'Teamwork');
    await userEvent.type(within(form).getByLabelText('Mô tả'), 'Phối hợp với đồng đội.');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu tiêu chí' }));
    expect(add).toHaveBeenCalledWith('tok', 't1', {
      key: 'teamwork',
      nameVi: 'Làm việc nhóm',
      nameEn: 'Teamwork',
      description: 'Phối hợp với đồng đội.',
      appliesTo: 'VERBAL',
    });
    expect(await screen.findByText('Làm việc nhóm')).toBeInTheDocument();
  });

  it('FR-48: hướng dẫn cho người phỏng vấn AI: hiện giá trị đang có, lưu cùng thông tin vị trí; xóa trắng → gửi null', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([track({ interviewerBrief: 'Đưa một bài thiết kế.' })]);
    const update = vi
      .spyOn(adminApi, 'updateTrack')
      .mockResolvedValueOnce(track({ interviewerBrief: 'Hỏi về rút gọn link.' }))
      .mockResolvedValueOnce(track({ interviewerBrief: null }));
    render(<TrackEditView token="tok" trackId="t1" />);
    const form = await screen.findByRole('form', { name: 'Thông tin vị trí' });
    const brief = within(form).getByLabelText('Hướng dẫn cho người phỏng vấn AI');
    expect(brief).toHaveValue('Đưa một bài thiết kế.');
    await userEvent.clear(brief);
    await userEvent.type(brief, '  Hỏi về rút gọn link.  ');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu thông tin' }));
    expect(update).toHaveBeenLastCalledWith('tok', 't1', {
      nameVi: 'Lập trình viên Backend',
      nameEn: 'Backend Developer',
      levels: ['intern', 'fresher'],
      interviewerBrief: 'Hỏi về rút gọn link.',
    });
    expect(await screen.findByText('Đã lưu thông tin vị trí.')).toBeInTheDocument();
    const again = within(await screen.findByRole('form', { name: 'Thông tin vị trí' })).getByLabelText('Hướng dẫn cho người phỏng vấn AI');
    expect(again).toHaveValue('Hỏi về rút gọn link.');
    await userEvent.clear(again);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thông tin' }));
    expect(update).toHaveBeenLastCalledWith('tok', 't1', expect.objectContaining({ interviewerBrief: null }));
  });

  it('không tìm thấy vị trí → thông báo', async () => {
    vi.spyOn(adminApi, 'tracks').mockResolvedValue([]);
    render(<TrackEditView token="tok" trackId="t9" />);
    expect(await screen.findByText('Không tìm thấy vị trí.')).toBeInTheDocument();
  });
});
