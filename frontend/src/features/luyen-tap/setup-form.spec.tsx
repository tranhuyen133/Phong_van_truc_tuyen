import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, billingApi, practiceApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router } from '@/test/mocks';
import { me, session, tracks } from './fixtures';
import { setupKey } from './practice-room';
import { SetupForm } from './setup-form';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/luyen-tap' };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(practiceApi, 'tracks').mockResolvedValue(tracks);
  vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 1, remaining: 2 });
});

describe('SetupForm (/luyen-tap/thiet-lap)', () => {
  it('hiện vị trí từ cấu hình, cấp độ, số buổi còn lại hôm nay', async () => {
    render(<SetupForm />);
    expect(await screen.findByRole('radio', { name: /Lập trình viên Backend/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Lập trình viên Frontend/ })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Fresher' })).toBeChecked();
    expect(screen.getByText(/Còn 2\/3 buổi hôm nay/)).toBeInTheDocument();
  });

  it('thẻ lựa chọn: tên ngắn, phần phụ là mô tả (số năm kinh nghiệm, tên tiếng Anh)', async () => {
    render(<SetupForm />);
    expect(await screen.findByRole('radio', { name: 'Lập trình viên Backend' })).toHaveAccessibleDescription(
      'Backend Developer',
    );
    expect(screen.getByRole('radio', { name: 'Intern' })).toHaveAccessibleDescription('Chưa đi làm');
    expect(screen.getByRole('radio', { name: 'Fresher' })).toHaveAccessibleDescription('Dưới 1 năm kinh nghiệm');
    expect(screen.getByRole('radio', { name: 'Junior' })).toHaveAccessibleDescription('1–2 năm kinh nghiệm');
  });

  it('bắt đầu: gửi lựa chọn và chuyển vào phòng luyện', async () => {
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'moi' }));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: /Lập trình viên Frontend/ }));
    await userEvent.click(screen.getByRole('radio', { name: 'Junior' }));
    await userEvent.click(screen.getByRole('radio', { name: 'English' }));
    await userEvent.click(screen.getByRole('radio', { name: '3 câu' }));
    await userEvent.type(screen.getByLabelText(/Mô tả công việc/), 'Tuyển React');
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu buổi luyện' }));

    expect(create).toHaveBeenCalledWith('tok', {
      trackId: 't-fe',
      level: 'junior',
      language: 'en',
      mainQuestionCount: 3,
      jdText: 'Tuyển React',
    });
    expect(router.push).toHaveBeenCalledWith('/luyen-tap/moi');
  });

  it('FR-07 T7: tạo xong lưu thiết lập vào sessionStorage (cho "Thử lại" ở phòng luyện khi câu đầu lỗi)', async () => {
    sessionStorage.clear();
    vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'moi' }));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: /Lập trình viên Frontend/ }));
    await userEvent.click(screen.getByRole('radio', { name: 'Junior' }));
    await userEvent.click(screen.getByRole('radio', { name: '3 câu' }));
    await userEvent.type(screen.getByLabelText(/Mô tả công việc/), 'Tuyển React');
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu buổi luyện' }));
    expect(JSON.parse(sessionStorage.getItem(setupKey('moi')) ?? 'null')).toEqual({
      trackId: 't-fe',
      level: 'junior',
      language: 'vi',
      mainQuestionCount: 3,
      jdText: 'Tuyển React',
    });
  });

  it('chưa đồng ý (403): hiện hộp đồng ý; đồng ý thì ghi lại rồi tạo buổi', async () => {
    const create = vi
      .spyOn(practiceApi, 'create')
      .mockRejectedValueOnce(new ApiError(403, ['Bạn cần đồng ý']))
      .mockResolvedValueOnce(session({ id: 'sau-dong-y' }));
    const consent = vi.spyOn(practiceApi, 'consent').mockResolvedValue({ dataConsentAt: 'x' });
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));

    const dialog = await screen.findByRole('dialog', { name: /Đồng ý xử lý dữ liệu/ });
    expect(dialog).toHaveTextContent(/180 ngày/);
    expect(within(dialog).getByRole('link', { name: /Chính sách dữ liệu cá nhân/ })).toHaveAttribute('href', '/chinh-sach-du-lieu');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đồng ý và bắt đầu' }));

    expect(consent).toHaveBeenCalledWith('tok');
    expect(create).toHaveBeenCalledTimes(2);
    expect(router.push).toHaveBeenCalledWith('/luyen-tap/sau-dong-y');
  });

  it('từ chối đồng ý: không tạo buổi', async () => {
    const create = vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(403, ['Bạn cần đồng ý']));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Không đồng ý' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(create).toHaveBeenCalledTimes(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('hết lượt hôm nay: nút bị khóa và có lời giải thích', async () => {
    vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 3, remaining: 0 });
    render(<SetupForm />);
    expect(await screen.findByText(/Bạn đã dùng hết 3 buổi hôm nay/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bắt đầu buổi luyện' })).toBeDisabled();
    // Spec goi-tra-phi: hết lượt thì chỉ đường sang trang Gói.
    expect(screen.getByRole('link', { name: 'Xem gói Pro' })).toHaveAttribute('href', '/goi');
  });

  it('backend báo 429 hoặc 503: hiện câu báo, ở lại trang', async () => {
    vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(503, ['Hệ thống tạm ngưng luyện tập']));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));
    expect(await screen.findByText('Hệ thống tạm ngưng luyện tập')).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('R3: AI đang tắt (503 AI_DISABLED) → hiện đúng câu của server, ở lại trang, không có link gói', async () => {
    vi.spyOn(practiceApi, 'create').mockRejectedValue(
      new ApiError(503, ['Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé.'], 'AI_DISABLED'),
    );
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));
    expect(await screen.findByText('Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé.')).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.queryByRole('link', { name: 'Xem gói Pro' })).toBeNull();
  });

  it('email chưa xác minh (403 EMAIL_NOT_VERIFIED): không hỏi đồng ý, báo cần xác minh, cho gửi lại email', async () => {
    vi.spyOn(practiceApi, 'create').mockRejectedValue(
      new ApiError(403, ['Bạn cần xác minh email trước khi bắt đầu buổi luyện.'], 'EMAIL_NOT_VERIFIED'),
    );
    const resend = vi.spyOn(authApi, 'resendVerification').mockResolvedValue(undefined);
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Xác minh email để bắt đầu');
    expect(alert).toHaveTextContent('lan@devmail.vn');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(within(alert).getByRole('button', { name: 'Gửi lại email xác minh' }));
    expect(resend).toHaveBeenCalledWith('lan@devmail.vn');
    expect(await screen.findByRole('status')).toHaveTextContent('Đã gửi lại email xác minh');
  });
});

describe('SetupForm: vòng code (spec vong-code)', () => {
  it('chọn "Vòng code": hiện ngôn ngữ lập trình, ẩn số câu và JD; gửi mode CODE, 3 câu chính', async () => {
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'code1', mode: 'CODE', codeLanguage: 'javascript' }));
    render(<SetupForm />);
    expect(await screen.findByRole('radio', { name: 'Hỏi đáp' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Vòng code' }));

    expect(screen.queryByRole('radio', { name: '5 câu' })).toBeNull();
    expect(screen.queryByLabelText(/Mô tả công việc/)).toBeNull();
    expect(screen.getByRole('radio', { name: 'Python' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'JavaScript' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu vòng code' }));

    expect(create).toHaveBeenCalledWith('tok', {
      trackId: 't-be',
      level: 'fresher',
      language: 'vi',
      mainQuestionCount: 3,
      mode: 'CODE',
      codeLanguage: 'javascript',
    });
    expect(router.push).toHaveBeenCalledWith('/luyen-tap/code1');
  });

  it('vị trí và cấp độ chưa có đề (422): hiện câu báo của backend', async () => {
    vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(422, ['Chưa có đề cho vị trí và cấp độ này']));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Vòng code' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu vòng code' }));
    expect(await screen.findByText('Chưa có đề cho vị trí và cấp độ này')).toBeInTheDocument();
  });

  it('FR-44: tạo buổi 429, gói miễn phí → hộp thoại hết lượt có "Xem gói Pro" và "Để sau"', async () => {
    vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 3 buổi hôm nay']));
    vi.spyOn(practiceApi, 'quota')
      .mockResolvedValueOnce({ limit: 3, usedToday: 1, remaining: 2 })
      .mockResolvedValueOnce({ limit: 3, usedToday: 3, remaining: 0 });
    vi.spyOn(billingApi, 'me').mockResolvedValue({ plan: 'FREE', proUntil: null, orders: [] });
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bạn đã dùng hết 3 buổi hôm nay' });
    expect(within(dialog).getByText(/Nâng cấp Pro để luyện tới 10 buổi mỗi ngày/)).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Xem gói Pro' })).toHaveAttribute('href', '/goi');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Để sau' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('FR-44: tạo buổi 429, đang Pro → hộp thoại báo lượt mới lúc 0 giờ, không có link gói', async () => {
    vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 10 buổi hôm nay']));
    vi.spyOn(practiceApi, 'quota')
      .mockResolvedValueOnce({ limit: 10, usedToday: 9, remaining: 1 })
      .mockResolvedValueOnce({ limit: 10, usedToday: 10, remaining: 0 });
    const until = new Date(Date.now() + 5 * 86_400_000).toISOString();
    vi.spyOn(billingApi, 'me').mockResolvedValue({ plan: 'PRO_30', proUntil: until, orders: [] });
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));
    const dialog = await screen.findByRole('dialog', { name: 'Bạn đã dùng hết 10 buổi hôm nay' });
    expect(within(dialog).getByText(/Lượt mới mở lúc 0 giờ \(giờ Việt Nam\)/)).toBeInTheDocument();
    expect(within(dialog).queryByRole('link', { name: 'Xem gói Pro' })).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('FR-44: tạo buổi 429 nhưng gọi lại hạn mức lỗi → vẫn mở hộp với câu của server, không có link gói', async () => {
    vi.spyOn(practiceApi, 'create').mockRejectedValue(new ApiError(429, ['Bạn đã dùng hết 3 buổi hôm nay']));
    vi.spyOn(practiceApi, 'quota')
      .mockResolvedValueOnce({ limit: 3, usedToday: 1, remaining: 2 })
      .mockRejectedValueOnce(new ApiError(0, ['Lỗi mạng']));
    vi.spyOn(billingApi, 'me').mockRejectedValue(new ApiError(0, ['Lỗi mạng']));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu buổi luyện' }));
    const dialog = await screen.findByRole('dialog', { name: 'Hết lượt hôm nay' });
    expect(within(dialog).getByText('Bạn đã dùng hết 3 buổi hôm nay')).toBeInTheDocument();
    expect(within(dialog).queryByRole('link', { name: 'Xem gói Pro' })).toBeNull();
  });
});

describe('SetupForm: vị trí không có vòng code (FR-48)', () => {
  it('codeRound false: không có "Loại buổi"; đã chọn "Vòng code" ở vị trí khác rồi đổi sang thì vẫn gửi buổi hỏi đáp', async () => {
    const design = {
      id: 't-sd',
      industry: 'it',
      slug: 'thiet-ke-he-thong',
      nameVi: 'Thiết kế hệ thống (Backend)',
      nameEn: 'System Design (Backend)',
      levels: ['junior'],
      codeRound: false,
      criteria: [],
    };
    vi.spyOn(practiceApi, 'tracks').mockResolvedValue([...tracks, design]);
    const create = vi.spyOn(practiceApi, 'create').mockResolvedValue(session({ id: 'sd1' }));
    render(<SetupForm />);
    await userEvent.click(await screen.findByRole('radio', { name: 'Vòng code' }));
    await userEvent.click(screen.getByRole('radio', { name: /Thiết kế hệ thống \(Backend\)/ }));
    expect(screen.queryByRole('group', { name: 'Loại buổi' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Vòng code' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu buổi luyện' }));
    expect(create).toHaveBeenCalledWith('tok', { trackId: 't-sd', level: 'junior', language: 'vi', mainQuestionCount: 5 });
  });
});
