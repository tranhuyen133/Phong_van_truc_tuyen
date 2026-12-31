/**
 * TOTP theo RFC 6238 (HMAC-SHA1, 6 số, chu kỳ 30 giây), chỉ dùng node:crypto. specs/xac-thuc-2-lop.
 * Hàm thuần: giờ hiện tại do nơi gọi truyền vào.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const PERIOD_MS = 30_000;
const DIGITS = 6;
/** Nhận mã của chu kỳ trước và sau (đồng hồ điện thoại lệch, gõ chậm). */
const DRIFT_STEPS = 1;
const SECRET_BYTES = 20;

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

/** Bỏ khoảng trắng, gạch, dấu "=" đệm; không phân biệt hoa thường. Ký tự lạ → lỗi. */
export function base32Decode(input: string): Buffer {
  const clean = input.replace(/[\s=-]/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error('Khóa base32 không hợp lệ');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** RFC 4226: mã của một bộ đếm. */
export function hotp(key: Buffer, counter: number, digits = DIGITS): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac('sha1', key).update(msg).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const bin = (mac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return bin.toString().padStart(digits, '0');
}

export function stepOf(nowMs: number): number {
  return Math.floor(nowMs / PERIOD_MS);
}

export function totpAt(secret: string, nowMs: number): string {
  return hotp(base32Decode(secret), stepOf(nowMs));
}

/**
 * Chu kỳ mà mã khớp (trong ±1 chu kỳ quanh `nowMs`), hoặc null.
 * Chu kỳ ≤ `lastStep` (mã đã dùng hoặc cũ hơn) không nhận: một mã chỉ dùng được một lần.
 */
export function matchStep(secret: string, code: string, nowMs: number, lastStep: number | null): number | null {
  const trimmed = code.trim();
  if (!/^\d{6}$/.test(trimmed)) return null;
  const key = base32Decode(secret);
  const given = Buffer.from(trimmed);
  const current = stepOf(nowMs);
  for (let step = current - DRIFT_STEPS; step <= current + DRIFT_STEPS; step++) {
    if (lastStep !== null && step <= lastStep) continue;
    if (timingSafeEqual(Buffer.from(hotp(key, step)), given)) return step;
  }
  return null;
}

export function generateSecret(): string {
  return base32Encode(randomBytes(SECRET_BYTES));
}

/** Link cho ứng dụng xác thực (định dạng Key Uri của Google Authenticator). */
export function otpauthUrl(secret: string, account: string, issuer: string): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({ secret, issuer, algorithm: 'SHA1', digits: String(DIGITS), period: String(PERIOD_MS / 1000) });
  return `otpauth://totp/${label}?${params.toString()}`;
}
