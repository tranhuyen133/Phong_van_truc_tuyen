import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, billingApi } from '@/lib/api';
import * as nav from '@/lib/navigate';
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
});

describe('PlansPage (/goi)', () => {
  it('gói miễn phí: hai thẻ gói có giá, lượt/ngày; thẻ Miễn phí "Đang dùng"; menu Gói đang sáng', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    render(<PlansPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Gói luyện tập' })).toBeInTheDocument();
    const free = await screen.findByRole('region', { name: 'Miễn phí' });
    const pro = screen.getByRole('region', { name: 'Pro 30 ngày' });
    expect(within(free).getByText('0 đ')).toBeInTheDocument();
    expect(within(free).getByText(/3 buổi mỗi ngày/)).toBeInTheDocument();
    expect(within(free).getByText('Đang dùng')).toBeInTheDocument();
    expect(within(pro).getByText('99.000 đ')).toBeInTheDocument();
    expect(within(pro).getByText(/10 buổi mỗi ngày/)).toBeInTheDocument();
    expect(within(pro).getByText(/Không tự gia hạn/)).toBeInTheDocument();
    expect(within(pro).getByRole('button', { name: 'Mua Pro 30 ngày' })).toBeEnabled();
    screen.getAllByRole('link', { name: /Gói/ }).forEach((l) => expect(l).toHaveAttribute('aria-current', 'page'));
  });

  it('bấm mua: tạo đơn rồi chuyển sang trang thanh toán', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    const create = vi.spyOn(billingApi, 'createOrder').mockResolvedValue({
      orderCode: 123,
      planCode: 'PRO_30',
      amountVnd: 99000,
      status: 'PENDING',
      paidAt: null,
      createdAt: '2026-12-15T00:00:00.000Z',
      checkoutUrl: 'https://pay.payos.vn/web/abc',
    });
    const go = vi.spyOn(nav, 'goToExternal').mockImplementation(() => undefined);
    render(<PlansPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mua Pro 30 ngày' }));
    expect(create).toHaveBeenCalledWith('tok', 'PRO_30');
    expect(go).toHaveBeenCalledWith('https://pay.payos.vn/web/abc');
  });

  it('tạo đơn lỗi (quá nhiều đơn, cổng bận): báo lỗi, không chuyển trang', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    vi.spyOn(billingApi, 'createOrder').mockRejectedValue(new ApiError(429, ['Bạn đã tạo quá nhiều đơn trong một giờ. Thử lại sau nhé.']));
    const go = vi.spyOn(nav, 'goToExternal').mockImplementation(() => undefined);
    render(<PlansPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Mua Pro 30 ngày' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('quá nhiều đơn');
    expect(go).not.toHaveBeenCalled();
  });

  it('đang Pro: thẻ Pro "Đang dùng", hạn dùng; nút gia hạn cộng dồn', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(proMe());
    render(<PlansPage />);
    const pro = await screen.findByRole('region', { name: 'Pro 30 ngày' });
    expect(await within(pro).findByText('Đang dùng')).toBeInTheDocument();
    expect(within(pro).getByText(/Pro đến 20\/12\/2026/)).toBeInTheDocument();
    expect(within(pro).getByRole('button', { name: 'Gia hạn thêm 30 ngày' })).toBeInTheDocument();
    expect(within(pro).getByText(/cộng vào hạn hiện tại/)).toBeInTheDocument();
  });

  it('chưa mở bán: nút mua bị khóa, có lời giải thích', async () => {
    vi.spyOn(billingApi, 'plans').mockResolvedValue(plans({ purchasable: false }));
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    render(<PlansPage />);
    expect(await screen.findByRole('button', { name: 'Mua Pro 30 ngày' })).toBeDisabled();
    expect(screen.getByText(/Chưa mở bán gói Pro/)).toBeInTheDocument();
  });
});
