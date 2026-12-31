import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi, billingApi } from '@/lib/api';
import * as nav from '@/lib/navigate';
import { saveToken } from '@/lib/session';
import { resetNavigation } from '@/test/mocks';
import { CheckoutPage } from './checkout-page';
import { freeMe, me, plans, proMe } from './fixtures';
import { proEnd } from './format';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/goi/thanh-toan' };
});

const ORDER = {
  orderCode: 123,
  planCode: 'PRO_30' as const,
  amountVnd: 99000,
  status: 'PENDING' as const,
  paidAt: null,
  createdAt: '2026-12-15T00:00:00.000Z',
  checkoutUrl: 'https://pay.payos.vn/web/abc',
};

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(billingApi, 'plans').mockResolvedValue(plans());
  vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
});

describe('proEnd: ngày hết Pro sau khi mua', () => {
  const now = new Date('2026-12-15T10:00:00.000Z');
  it('chưa có Pro hoặc đã hết: tính từ bây giờ; còn hạn: cộng dồn', () => {
    expect(proEnd(null, 30, now)).toBe('2027-01-14T10:00:00.000Z');
    expect(proEnd('2026-12-01T00:00:00.000Z', 30, now)).toBe('2027-01-14T10:00:00.000Z');
    expect(proEnd('2026-12-20T08:00:00.000Z', 30, now)).toBe('2027-01-19T08:00:00.000Z');
  });
});

describe('CheckoutPage (/goi/thanh-toan)', () => {
  it('tóm tắt đơn: gói, giá, tổng tiền, email; chỉ có chuyển khoản QR, không có ô nhập thẻ; mở trang không tạo đơn', async () => {
    const create = vi.spyOn(billingApi, 'createOrder');
    render(<CheckoutPage />);
    const sum = await screen.findByRole('region', { name: 'Tóm tắt đơn hàng' });
    expect(screen.getByRole('heading', { level: 1, name: 'Thanh toán gói Pro' })).toBeInTheDocument();
    expect(within(sum).getAllByText('99.000 đ')).toHaveLength(2);
    expect(within(sum).getByText('Pro 30 ngày')).toBeInTheDocument();
    expect(within(sum).getByText(/Không tự gia hạn/)).toBeInTheDocument();
    expect(screen.getByText('lan@devmail.vn')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Phương thức thanh toán' })).toHaveTextContent('Chuyển khoản QR');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText(/Visa|CVV|Ví điện tử/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Quay lại gói dịch vụ' })).toHaveAttribute('href', '/goi');
    expect(screen.queryByRole('navigation', { name: 'Điều hướng chính' })).toBeNull();
    expect(create).not.toHaveBeenCalled();
  });

  it('còn hạn Pro: nói rõ cộng dồn và ngày hết hạn mới', async () => {
    const proUntil = '2099-12-20T08:00:00.000Z';
    vi.spyOn(billingApi, 'me').mockResolvedValue(proMe({ proUntil }));
    render(<CheckoutPage />);
    const sum = await screen.findByRole('region', { name: 'Tóm tắt đơn hàng' });
    expect(within(sum).getByText('19/01/2100')).toBeInTheDocument();
    expect(within(sum).getByText(/cộng vào hạn hiện tại/)).toBeInTheDocument();
  });

  it('bấm Thanh toán hai lần nhanh: một đơn, rồi sang trang payOS', async () => {
    const create = vi.spyOn(billingApi, 'createOrder').mockResolvedValue(ORDER);
    const go = vi.spyOn(nav, 'goToExternal').mockImplementation(() => undefined);
    render(<CheckoutPage />);
    const pay = await screen.findByRole('button', { name: 'Thanh toán' });
    // Hai cú bấm trong cùng một nhịp, trước khi React kịp vẽ lại nút bị khóa.
    act(() => {
      pay.click();
      pay.click();
    });
    await waitFor(() => expect(go).toHaveBeenCalledWith('https://pay.payos.vn/web/abc'));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith('tok', 'PRO_30');
    expect(pay).toBeDisabled();
  });

  it('bấm Back từ payOS về (trình duyệt dựng lại trang cũ): nút dùng lại được', async () => {
    vi.spyOn(billingApi, 'createOrder').mockResolvedValue(ORDER);
    vi.spyOn(nav, 'goToExternal').mockImplementation(() => undefined);
    render(<CheckoutPage />);
    const pay = await screen.findByRole('button', { name: 'Thanh toán' });
    await userEvent.click(pay);
    expect(pay).toBeDisabled();
    act(() => void window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
    expect(pay).toBeEnabled();
  });

  it.each([
    [403, 'Bạn cần xác minh email trước khi mua gói.'],
    [429, 'Bạn đã tạo quá nhiều đơn trong một giờ. Thử lại sau nhé.'],
    [503, 'Cổng thanh toán đang bận, bạn thử lại sau.'],
  ])('lỗi %i: hiện câu của server, không chuyển trang, bấm lại được', async (status, message) => {
    vi.spyOn(billingApi, 'createOrder').mockRejectedValue(new ApiError(status, [message]));
    const go = vi.spyOn(nav, 'goToExternal').mockImplementation(() => undefined);
    render(<CheckoutPage />);
    const pay = await screen.findByRole('button', { name: 'Thanh toán' });
    await userEvent.click(pay);
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(go).not.toHaveBeenCalled();
    expect(pay).toBeEnabled();
  });

  it('chưa mở bán: khóa nút, có lời giải thích', async () => {
    vi.spyOn(billingApi, 'plans').mockResolvedValue(plans({ purchasable: false }));
    render(<CheckoutPage />);
    expect(await screen.findByRole('button', { name: 'Thanh toán' })).toBeDisabled();
    expect(screen.getByText(/Chưa mở bán gói Pro/)).toBeInTheDocument();
  });

  it('không tải được gói: báo lỗi, có đường quay lại', async () => {
    vi.spyOn(billingApi, 'plans').mockRejectedValue(new ApiError(500, ['Máy chủ lỗi.']));
    render(<CheckoutPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Máy chủ lỗi.');
    expect(screen.getByRole('link', { name: 'Quay lại gói dịch vụ' })).toBeInTheDocument();
  });
});
