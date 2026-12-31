import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi, billingApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router, setSearchParams } from '@/test/mocks';
import { me, orderStatus } from './fixtures';
import { FakePayPage } from './fake-pay-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, useSearchParams: () => m.searchParams, useParams: () => m.params, usePathname: () => '/goi/thanh-toan-gia' };
});

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
  saveToken('tok');
  vi.spyOn(authApi, 'me').mockResolvedValue(me);
  vi.spyOn(billingApi, 'order').mockResolvedValue(orderStatus());
  setSearchParams('ma=123');
});

describe('FakePayPage (/goi/thanh-toan-gia, chỉ khi phát triển)', () => {
  it('nói rõ là trang giả, hiện số tiền; "Thanh toán thành công" gọi mô phỏng rồi về trang kết quả', async () => {
    const pay = vi.spyOn(billingApi, 'fakePay').mockResolvedValue(orderStatus({ status: 'PAID' }));
    render(<FakePayPage />);
    expect(await screen.findByText(/Trang thanh toán giả/)).toBeInTheDocument();
    expect(await screen.findByText('99.000 đ')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thanh toán thành công' }));
    expect(pay).toHaveBeenCalledWith('tok', '123');
    expect(router.push).toHaveBeenCalledWith('/goi/ket-qua?ma=123');
  });

  it('"Hủy thanh toán" về trang kết quả với huy=1', async () => {
    render(<FakePayPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Hủy thanh toán' }));
    expect(router.push).toHaveBeenCalledWith('/goi/ket-qua?ma=123&huy=1');
  });
});
