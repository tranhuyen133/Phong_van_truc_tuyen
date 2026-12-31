import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, billingApi, practiceApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { freeMe, me, plans, proMe } from './fixtures';
import { PlansPage } from './plans-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/goi' };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(billingApi, 'plans').mockResolvedValue(plans());
  vi.spyOn(practiceApi, 'quota').mockResolvedValue({ limit: 3, usedToday: 1, remaining: 2 });
});

describe('PlansPage (/goi)', () => {
  it('gói miễn phí: hai thẻ gói có giá, lượt/ngày; thẻ Miễn phí "Đang dùng"; menu Gói đang sáng', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    render(<PlansPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Gói dịch vụ cho người tìm việc' })).toBeInTheDocument();
    const free = await screen.findByRole('region', { name: 'Miễn phí' });
    const pro = screen.getByRole('region', { name: 'Pro 30 ngày' });
    expect(within(free).getByText('0 đ')).toBeInTheDocument();
    expect(within(free).getByText(/3 buổi mỗi ngày/)).toBeInTheDocument();
    expect(within(free).getByText('Đang dùng')).toBeInTheDocument();
    expect(within(pro).getByText('99.000 đ')).toBeInTheDocument();
    expect(within(pro).getByText(/10 buổi mỗi ngày/)).toBeInTheDocument();
    expect(within(pro).getByText(/Không tự gia hạn/)).toBeInTheDocument();
    expect(within(pro).getByRole('link', { name: 'Nâng cấp Pro' })).toBeInTheDocument();
    screen.getAllByRole('link', { name: /Gói/ }).forEach((l) => expect(l).toHaveAttribute('aria-current', 'page'));
  });

  it('nút nâng cấp dẫn tới trang thanh toán, chưa tạo đơn', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    const create = vi.spyOn(billingApi, 'createOrder');
    render(<PlansPage />);
    expect(await screen.findByRole('link', { name: 'Nâng cấp Pro' })).toHaveAttribute('href', '/goi/thanh-toan');
    expect(create).not.toHaveBeenCalled();
  });

  it('quyền lợi CV lấy từ API: lượt chấm CV, thư xin việc và viết lại đoạn thư, trên thẻ và trong bảng', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    const data = plans();
    data.plans[1] = { ...data.plans[1], cvAiDaily: 12, cvRewriteDaily: 60 };
    vi.spyOn(billingApi, 'plans').mockResolvedValue(data);
    render(<PlansPage />);
    const pro = await screen.findByRole('region', { name: 'Pro 30 ngày' });
    expect(within(pro).getByText(/12 lượt chấm CV hoặc tạo thư/)).toBeInTheDocument();
    expect(within(pro).getByText(/60 lượt viết lại/)).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'So sánh hai gói' });
    expect(within(table).getByRole('row', { name: /Chấm CV, so khớp JD, tạo thư/ })).toHaveTextContent(/2 lượt.*12 lượt/);
    expect(within(table).getByRole('row', { name: /Viết lại từng đoạn thư/ })).toHaveTextContent(/10 lượt.*60 lượt/);
    expect(document.body.textContent).not.toMatch(/không giới hạn buổi|PDF \/ DOCX|giọng nói/i);
  });

  it('đang Pro: thẻ Pro "Đang dùng", hạn dùng; nút gia hạn cộng dồn', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(proMe());
    render(<PlansPage />);
    const pro = await screen.findByRole('region', { name: 'Pro 30 ngày' });
    expect(await within(pro).findByText('Đang dùng')).toBeInTheDocument();
    expect(within(pro).getByText(/Pro đến 20\/12\/2026/)).toBeInTheDocument();
    expect(within(pro).getByRole('link', { name: 'Gia hạn thêm 30 ngày' })).toHaveAttribute('href', '/goi/thanh-toan');
    expect(within(pro).getByText(/cộng vào hạn hiện tại/)).toBeInTheDocument();
  });

  it('chưa mở bán: nút mua bị khóa, có lời giải thích', async () => {
    vi.spyOn(billingApi, 'plans').mockResolvedValue(plans({ purchasable: false }));
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    render(<PlansPage />);
    expect(await screen.findByRole('button', { name: 'Nâng cấp Pro' })).toBeDisabled();
    expect(screen.getByText(/Chưa mở bán gói Pro/)).toBeInTheDocument();
  });

  it('đối chiếu Stitch #21: số buổi còn lại hôm nay, bảng so sánh chi tiết, câu hỏi thường gặp', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    render(<PlansPage />);
    expect(await screen.findByText('Bạn còn 2/3 buổi hôm nay')).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'So sánh hai gói' });
    const rows = within(table).getAllByRole('row');
    expect(rows[0]).toHaveTextContent('Miễn phí');
    expect(rows[0]).toHaveTextContent('Pro 30 ngày');
    expect(within(table).getByRole('row', { name: /Số buổi mỗi ngày/ })).toHaveTextContent(/3.*10/);
    expect(within(table).getByRole('row', { name: /Tự gia hạn/ })).toHaveTextContent('Không');
    const faq = screen.getByRole('region', { name: 'Câu hỏi thường gặp' });
    expect(within(faq).getByText('Gói Pro có tự trừ tiền hằng tháng không?')).toBeInTheDocument();
    expect(within(faq).getByText('Hết hạn Pro thì buổi cũ và nhận xét có mất không?')).toBeInTheDocument();
    expect(within(faq).getByText('Thanh toán bằng cách nào?')).toBeInTheDocument();
    expect(within(faq).getByText('Lượt chưa dùng có cộng dồn sang hôm sau không?')).toBeInTheDocument();
  });

  it('không lấy được số buổi còn lại: ẩn dòng đó, trang vẫn hiện', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    vi.spyOn(practiceApi, 'quota').mockRejectedValue(new ApiError(500, ['lỗi']));
    render(<PlansPage />);
    expect(await screen.findByRole('region', { name: 'Pro 30 ngày' })).toBeInTheDocument();
    expect(screen.queryByText(/buổi hôm nay/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

