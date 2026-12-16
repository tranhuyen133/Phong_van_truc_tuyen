import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { billingApi } from '@/lib/api';
import { BillingSection } from './billing-section';
import { freeMe, proMe } from './fixtures';

beforeEach(() => vi.restoreAllMocks());

describe('BillingSection (trang Tài khoản)', () => {
  it('gói miễn phí, chưa có đơn: nêu gói, link xem gói Pro', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(freeMe());
    render(<BillingSection token="tok" />);
    const s = await screen.findByRole('region', { name: 'Gói và thanh toán' });
    expect(await within(s).findByText('Miễn phí')).toBeInTheDocument();
    expect(within(s).getByText(/Chưa có thanh toán nào/)).toBeInTheDocument();
    expect(within(s).getByRole('link', { name: 'Xem gói Pro' })).toHaveAttribute('href', '/goi');
  });

  it('đang Pro: hạn dùng và bảng lịch sử đơn (mã, ngày, số tiền, trạng thái)', async () => {
    vi.spyOn(billingApi, 'me').mockResolvedValue(proMe());
    render(<BillingSection token="tok" />);
    const s = await screen.findByRole('region', { name: 'Gói và thanh toán' });
    expect(await within(s).findByText(/Pro đến 20\/12\/2026/)).toBeInTheDocument();
    const table = within(s).getByRole('table', { name: 'Lịch sử thanh toán' });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent('1765800000123');
    expect(rows[1]).toHaveTextContent('20/11/2026');
    expect(rows[1]).toHaveTextContent('99.000 đ');
    expect(rows[1]).toHaveTextContent('Đã thanh toán');
    expect(rows[2]).toHaveTextContent('Đã hủy');
  });
});
