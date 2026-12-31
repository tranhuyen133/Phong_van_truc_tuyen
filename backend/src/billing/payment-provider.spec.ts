import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  createPaymentProvider,
  DisabledPaymentProvider,
  FAKE_CHECKSUM_KEY,
  FakePaymentProvider,
  PayosProvider,
} from './payment-provider.js';
import { signCreateRequest, signData } from './payos-signature.js';

const KEYS = { PAYOS_CLIENT_ID: 'cid', PAYOS_API_KEY: 'akey', PAYOS_CHECKSUM_KEY: 'ckey' };
const link = {
  orderCode: 77,
  amount: 99000,
  description: 'PRO000077',
  returnUrl: 'https://app.vn/goi/ket-qua?ma=77',
  cancelUrl: 'https://app.vn/goi/ket-qua?ma=77&huy=1',
  expiredAt: 1_800_000_000,
};

describe('Chọn nhà cung cấp thanh toán theo biến môi trường', () => {
  it('đủ 3 khóa payOS → payOS thật, mua được', () => {
    const p = createPaymentProvider({ NODE_ENV: 'production', ...KEYS });
    expect(p).toBeInstanceOf(PayosProvider);
    expect(p.purchasable).toBe(true);
  });
  it('production thiếu khóa → tắt mua (không chặn khởi động)', () => {
    const p = createPaymentProvider({ NODE_ENV: 'production', PAYOS_CLIENT_ID: 'cid' });
    expect(p).toBeInstanceOf(DisabledPaymentProvider);
    expect(p.purchasable).toBe(false);
  });
  it('dev/test thiếu khóa → nhà cung cấp giả', () => {
    expect(createPaymentProvider({ NODE_ENV: 'development' })).toBeInstanceOf(FakePaymentProvider);
    expect(createPaymentProvider({ NODE_ENV: 'test' })).toBeInstanceOf(FakePaymentProvider);
  });
});

describe('PayosProvider', () => {
  it('tạo link: POST /v2/payment-requests, header x-client-id/x-api-key, body có chữ ký; trả checkoutUrl, paymentLinkId', async () => {
    const fetchFn = vi.fn(async () =>
      Response.json({ code: '00', desc: 'success', data: { checkoutUrl: 'https://pay.payos.vn/web/abc', paymentLinkId: 'abc' } }),
    );
    const p = new PayosProvider({ clientId: 'cid', apiKey: 'akey', checksumKey: 'ckey', baseUrl: 'https://payos.test' }, fetchFn);
    expect(await p.createLink(link)).toEqual({ checkoutUrl: 'https://pay.payos.vn/web/abc', paymentLinkId: 'abc' });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://payos.test/v2/payment-requests');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ 'x-client-id': 'cid', 'x-api-key': 'akey', 'content-type': 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual({ ...link, signature: signCreateRequest('ckey', link) });
  });

  it('payOS trả code khác "00" hoặc lỗi mạng → 503, không lộ khóa trong thông báo', async () => {
    const bad = new PayosProvider(
      { clientId: 'cid', apiKey: 'akey', checksumKey: 'ckey', baseUrl: 'https://payos.test' },
      async () => Response.json({ code: '20', desc: 'Mã kiểm tra(signature) không hợp lệ' }),
    );
    await expect(bad.createLink(link)).rejects.toBeInstanceOf(ServiceUnavailableException);
    const down = new PayosProvider(
      { clientId: 'cid', apiKey: 'akey', checksumKey: 'ckey', baseUrl: 'https://payos.test' },
      async () => {
        throw new Error('ECONNRESET');
      },
    );
    await expect(down.createLink(link)).rejects.toThrow(/Cổng thanh toán đang bận/);
  });

  it('kiểm webhook bằng checksum key: đúng → trả data; sai → null', () => {
    const p = new PayosProvider({ clientId: 'cid', apiKey: 'akey', checksumKey: 'ckey', baseUrl: 'https://payos.test' });
    const data = { orderCode: 77, amount: 99000, code: '00', desc: 'success', paymentLinkId: 'abc' };
    expect(p.verifyWebhook({ code: '00', success: true, data, signature: signData('ckey', data) })).toEqual(data);
    expect(p.verifyWebhook({ code: '00', success: true, data, signature: signData('khac', data) })).toBeNull();
    expect(p.verifyWebhook({ data: 'x', signature: 'y' })).toBeNull();
    expect(p.verifyWebhook(null)).toBeNull();
  });
});

describe('FakePaymentProvider', () => {
  it('link trỏ về trang thanh toán giả của frontend; webhook ký bằng khóa giả công khai', async () => {
    const p = new FakePaymentProvider('http://localhost:3000');
    expect(await p.createLink(link)).toEqual({
      checkoutUrl: 'http://localhost:3000/goi/thanh-toan-gia?ma=77',
      paymentLinkId: 'gia-77',
    });
    const data = { orderCode: 77, amount: 99000, code: '00' };
    expect(p.verifyWebhook({ data, signature: signData(FAKE_CHECKSUM_KEY, data) })).toEqual(data);
    expect(p.isFake).toBe(true);
  });
});
