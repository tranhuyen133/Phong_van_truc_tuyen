import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Chữ ký payOS (tài liệu payos.vn/docs, đọc 2026-12-15). Không dùng thư viện (spec goi-tra-phi, quyết định 8).
 * - Tạo link: HMAC-SHA256(checksum key) của `amount=…&cancelUrl=…&description=…&orderCode=…&returnUrl=…`, giá trị để nguyên.
 * - Webhook: chữ ký tính trên `data`: sắp khóa theo chữ cái, bỏ khóa undefined, null thành rỗng, mảng thành JSON với khóa
 *   từng phần tử đã sắp; nối `khóa=giá trị` bằng `&`.
 */
export interface CreateSignFields {
  orderCode: number;
  amount: number;
  description: string;
  returnUrl: string;
  cancelUrl: string;
}

const hmacHex = (key: string, s: string) => createHmac('sha256', key).update(s, 'utf8').digest('hex');

export function signCreateRequest(key: string, f: CreateSignFields): string {
  return hmacHex(
    key,
    `amount=${f.amount}&cancelUrl=${f.cancelUrl}&description=${f.description}&orderCode=${f.orderCode}&returnUrl=${f.returnUrl}`,
  );
}

function sortKeys(v: unknown): unknown {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return v;
  return Object.fromEntries(Object.keys(v).sort().map((k) => [k, (v as Record<string, unknown>)[k]]));
}

function valueString(v: unknown): string {
  if (v === null || v === undefined || v === 'null' || v === 'undefined') return '';
  if (Array.isArray(v)) return JSON.stringify(v.map(sortKeys));
  if (typeof v === 'object') return JSON.stringify(sortKeys(v));
  return String(v as string | number | boolean | bigint);
}

export function dataString(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort()
    .filter((k) => data[k] !== undefined)
    .map((k) => `${k}=${valueString(data[k])}`)
    .join('&');
}

export function signData(key: string, data: Record<string, unknown>): string {
  return hmacHex(key, dataString(data));
}

/** So sánh thời gian hằng (không lộ chữ ký đúng qua thời gian phản hồi). */
export function verifyData(key: string, data: Record<string, unknown>, signature: unknown): boolean {
  if (typeof signature !== 'string' || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = Buffer.from(signData(key, data), 'hex');
  return timingSafeEqual(expected, Buffer.from(signature.toLowerCase(), 'hex'));
}
