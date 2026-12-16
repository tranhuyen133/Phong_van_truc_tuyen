/**
 * Mã hóa khóa TOTP trước khi lưu DB (AES-256-GCM). Lộ bản sao DB mà không có TOTP_ENC_KEY thì không tính được mã.
 * Dạng lưu: `iv.tag.ciphertext`, mỗi phần base64url. Không in khóa hay giá trị ra log.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { nodeEnvOf } from '../../config/env-check.js';

const IV_BYTES = 12;
const KEY_BYTES = 32;

/** `openssl rand -base64 32`. Sai định dạng → lỗi (không in giá trị). */
export function parseEncKey(raw: string): Buffer {
  const value = raw.trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error('TOTP_ENC_KEY phải là base64 của 32 byte');
  const key = Buffer.from(value, 'base64');
  if (key.length !== KEY_BYTES) throw new Error('TOTP_ENC_KEY phải là base64 của 32 byte');
  return key;
}

/**
 * Khóa từ môi trường. Production thiếu → lỗi. Dev/test thiếu → khóa cố định chỉ dành cho dev (`devFallback`),
 * để máy dev không phải đặt thêm biến. Đặt mà sai định dạng → lỗi ở mọi môi trường.
 */
export function totpKeyFromEnv(env: NodeJS.ProcessEnv): { key: Buffer; devFallback: boolean } {
  const raw = env.TOTP_ENC_KEY?.trim();
  if (raw) return { key: parseEncKey(raw), devFallback: false };
  const nodeEnv = nodeEnvOf(env);
  if (nodeEnv === 'production' || nodeEnv === 'invalid') throw new Error('Thiếu biến môi trường TOTP_ENC_KEY');
  return { key: createHash('sha256').update('chi-dung-cho-dev:totp').digest(), devFallback: true };
}

export function encryptSecret(key: Buffer, plain: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}

export function decryptSecret(key: Buffer, stored: string): string {
  const parts = stored.split('.');
  if (parts.length !== 3) throw new Error('Khóa TOTP đã lưu không hợp lệ');
  const [iv, tag, data] = parts.map((p) => Buffer.from(p, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
