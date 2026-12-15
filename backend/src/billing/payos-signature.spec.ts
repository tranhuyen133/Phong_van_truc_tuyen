import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { signCreateRequest, signData, verifyData } from './payos-signature.js';

const KEY = 'khoa-kiem-tra';
const hmac = (s: string) => createHmac('sha256', KEY).update(s).digest('hex');

describe('Chữ ký payOS (spec goi-tra-phi)', () => {
  it('tạo link: HMAC-SHA256 của đúng 5 trường theo thứ tự chữ cái, giá trị để nguyên', () => {
    const sig = signCreateRequest(KEY, {
      orderCode: 123,
      amount: 99000,
      description: 'PRO000123',
      returnUrl: 'https://app.vn/goi/ket-qua?ma=123',
      cancelUrl: 'https://app.vn/goi/ket-qua?ma=123&huy=1',
    });
    expect(sig).toBe(
      hmac(
        'amount=99000&cancelUrl=https://app.vn/goi/ket-qua?ma=123&huy=1&description=PRO000123&orderCode=123&returnUrl=https://app.vn/goi/ket-qua?ma=123',
      ),
    );
  });

  it('dữ liệu webhook: sắp khóa theo chữ cái, null thành rỗng, bỏ khóa undefined, mảng thành JSON với khóa đã sắp', () => {
    const sig = signData(KEY, {
      orderCode: 123,
      amount: 3000,
      desc: 'Thành công',
      counterAccountName: null,
      bo: undefined,
      items: [{ quantity: 1, name: 'Pro' }],
    });
    expect(sig).toBe(hmac('amount=3000&counterAccountName=&desc=Thành công&items=[{"name":"Pro","quantity":1}]&orderCode=123'));
  });

  it('kiểm chữ ký: đúng → true; sửa số tiền, chữ ký sai độ dài, không phải chuỗi → false', () => {
    const data = { orderCode: 5, amount: 99000, code: '00' };
    const sig = signData(KEY, data);
    expect(verifyData(KEY, data, sig)).toBe(true);
    expect(verifyData(KEY, { ...data, amount: 1000 }, sig)).toBe(false);
    expect(verifyData(KEY, data, 'abc')).toBe(false);
    expect(verifyData(KEY, data, undefined)).toBe(false);
  });
});
