import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminApi, type ScorecardTemplate } from '@/lib/api';
import { ScorecardsView } from './scorecards-page';

const crit = (name: string, required = true) => ({ name, required, levels: ['m1', 'm2', 'm3', 'm4'] });
const A: ScorecardTemplate = { id: 'a', name: 'Backend chuẩn', isDefault: true, criteria: [crit('Giải quyết vấn đề'), crit('Giao tiếp', false)] };
const B: ScorecardTemplate = { id: 'b', name: 'Frontend', isDefault: false, criteria: [crit('HTML')] };
const names = () => screen.getAllByLabelText(/^Tên tiêu chí \d+$/).map((x) => (x as HTMLInputElement).value);

beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(adminApi, 'scorecardTemplates').mockResolvedValue([A, B]);
});

describe('ScorecardsView (/quan-tri/cai-dat/mau-scorecard)', () => {
  it('mở mẫu mặc định; đổi thứ tự bằng nút, thêm tiêu chí, lưu đúng thứ tự', async () => {
    const save = vi.spyOn(adminApi, 'replaceScorecardTemplate').mockImplementation(async (_t, id, b) => ({ ...A, ...b, id }));
    const user = userEvent.setup();
    render(<ScorecardsView token="tok" />);
    expect(await screen.findByLabelText('Tên mẫu scorecard')).toHaveValue('Backend chuẩn');
    expect(screen.getByRole('button', { name: 'Đưa tiêu chí 1 lên' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Đưa tiêu chí 2 lên' }));
    expect(names()).toEqual(['Giao tiếp', 'Giải quyết vấn đề']);
    await user.click(screen.getByRole('button', { name: 'Thêm tiêu chí' }));
    await user.type(screen.getByLabelText('Tên tiêu chí 3'), 'Mới');
    const third = screen.getByRole('group', { name: 'Tiêu chí 3' });
    for (const [i, box] of within(third).getAllByLabelText(/^Mức \d/).entries()) await user.type(box, `x${i + 1}`);
    await user.click(screen.getByRole('button', { name: 'Lưu mẫu' }));
    expect(save).toHaveBeenCalledWith('tok', 'a', {
      name: 'Backend chuẩn',
      criteria: [crit('Giao tiếp', false), crit('Giải quyết vấn đề'), { name: 'Mới', required: true, levels: ['x1', 'x2', 'x3', 'x4'] }],
    });
    expect(await screen.findByText('Đã lưu mẫu.')).toBeInTheDocument();
  });

  it('bố cục theo ảnh Stitch: đường dẫn, số thứ tự, công tắc Bắt buộc, không có menu con', async () => {
    render(<ScorecardsView token="tok" />);
    const first = await screen.findByRole('group', { name: 'Tiêu chí 1' });
    expect(screen.getByRole('heading', { name: 'Mẫu scorecard đánh giá' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Đường dẫn' })).getByRole('link', { name: 'Cài đặt' })).toHaveAttribute('href', '/quan-tri/cai-dat');
    expect(screen.queryByRole('navigation', { name: 'Mục cài đặt' })).not.toBeInTheDocument();
    expect(screen.getByText('2 mẫu')).toBeInTheDocument();
    expect(within(first).getByText('01')).toBeInTheDocument();
    expect(within(first).getByRole('switch', { name: 'Bắt buộc' })).toBeChecked();
  });

  it('kéo thẻ 1 thả vào thẻ 2 thì đổi thứ tự', async () => {
    render(<ScorecardsView token="tok" />);
    const first = await screen.findByRole('group', { name: 'Tiêu chí 1' });
    const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: '' };
    fireEvent.dragStart(within(first).getByTitle('Kéo để đổi thứ tự'), { dataTransfer });
    const second = screen.getByRole('group', { name: 'Tiêu chí 2' });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.drop(second, { dataTransfer });
    expect(names()).toEqual(['Giao tiếp', 'Giải quyết vấn đề']);
  });

  it('thiếu mô tả mức hoặc không có tiêu chí bắt buộc: báo, không gọi API', async () => {
    const save = vi.spyOn(adminApi, 'replaceScorecardTemplate');
    const user = userEvent.setup();
    render(<ScorecardsView token="tok" />);
    const first = await screen.findByRole('group', { name: 'Tiêu chí 1' });
    await user.click(within(first).getByLabelText('Bắt buộc'));
    await user.click(screen.getByRole('button', { name: 'Lưu mẫu' }));
    expect(screen.getByText('Cần ít nhất một tiêu chí bắt buộc.')).toBeInTheDocument();
    await user.click(within(first).getByLabelText('Bắt buộc'));
    await user.clear(within(first).getAllByLabelText(/^Mức \d/)[0]);
    await user.click(screen.getByRole('button', { name: 'Lưu mẫu' }));
    expect(screen.getByText('Tiêu chí 1: cần đủ mô tả 4 mức.')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it('đang sửa dở mà chuyển mẫu thì hỏi lại; từ chối thì giữ nguyên', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    render(<ScorecardsView token="tok" />);
    await user.type(await screen.findByLabelText('Tên mẫu scorecard'), ' 2');
    await user.click(screen.getByRole('button', { name: /Frontend/ }));
    expect(confirm).toHaveBeenCalled();
    expect(screen.getByLabelText('Tên mẫu scorecard')).toHaveValue('Backend chuẩn 2');
    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: /Frontend/ }));
    expect(screen.getByLabelText('Tên mẫu scorecard')).toHaveValue('Frontend');
  });

  it('nhân bản, đặt mặc định, xóa (xác nhận); mẫu mặc định không có nút xóa; mẫu mới gọi API tạo', async () => {
    const dup = vi.spyOn(adminApi, 'duplicateScorecardTemplate').mockResolvedValue({ ...A, id: 'c', name: 'Backend chuẩn (bản sao)', isDefault: false });
    const def = vi.spyOn(adminApi, 'setDefaultScorecardTemplate').mockResolvedValue({ ...B, isDefault: true });
    const del = vi.spyOn(adminApi, 'deleteScorecardTemplate').mockResolvedValue(undefined);
    const create = vi.spyOn(adminApi, 'createScorecardTemplate');
    const user = userEvent.setup();
    render(<ScorecardsView token="tok" />);
    await screen.findByLabelText('Tên mẫu scorecard');
    expect(screen.queryByRole('button', { name: 'Xóa mẫu' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nhân bản mẫu' }));
    expect(dup).toHaveBeenCalledWith('tok', 'a');
    expect(await screen.findByDisplayValue('Backend chuẩn (bản sao)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Xóa mẫu' }));
    expect(del).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Xác nhận xóa' }));
    expect(del).toHaveBeenCalledWith('tok', 'c');
    await user.click(await screen.findByRole('button', { name: /Frontend/ }));
    await user.click(screen.getByRole('button', { name: 'Đặt làm mặc định' }));
    expect(def).toHaveBeenCalledWith('tok', 'b');
    await user.click(screen.getByRole('button', { name: 'Mẫu mới' }));
    expect(screen.getByLabelText('Tên mẫu scorecard')).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Lưu mẫu' }));
    expect(screen.getByText('Nhập tên mẫu.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});
