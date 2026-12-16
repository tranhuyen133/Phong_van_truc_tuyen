import { randomBytes } from 'node:crypto';
import { decryptSecret, encryptSecret, parseEncKey, totpKeyFromEnv } from './secret-cipher.js';

const KEY = randomBytes(32);

describe('Mã hóa khóa TOTP (AES-256-GCM)', () => {
  it('mã hóa rồi giải mã ra đúng; hai lần mã hóa cho hai chuỗi khác nhau', () => {
    const a = encryptSecret(KEY, 'GEZDGNBVGY3TQOJQ');
    const b = encryptSecret(KEY, 'GEZDGNBVGY3TQOJQ');
    expect(a).not.toBe(b);
    expect(a).not.toContain('GEZDGNBVGY3TQOJQ');
    expect(decryptSecret(KEY, a)).toBe('GEZDGNBVGY3TQOJQ');
  });

  it('sửa một ký tự hoặc dùng khóa khác thì giải mã lỗi', () => {
    const enc = encryptSecret(KEY, 'GEZDGNBVGY3TQOJQ');
    const parts = enc.split('.');
    const last = parts[2];
    parts[2] = (last[0] === 'A' ? 'B' : 'A') + last.slice(1);
    expect(() => decryptSecret(KEY, parts.join('.'))).toThrow();
    expect(() => decryptSecret(randomBytes(32), enc)).toThrow();
    expect(() => decryptSecret(KEY, 'khong-hop-le')).toThrow();
  });

  it('khóa môi trường phải là base64 của đúng 32 byte', () => {
    expect(parseEncKey(KEY.toString('base64')).equals(KEY)).toBe(true);
    expect(() => parseEncKey(randomBytes(16).toString('base64'))).toThrow();
    expect(() => parseEncKey('chu-khong-phai-base64!!')).toThrow();
  });

  it('production thiếu khóa thì lỗi; dev/test thiếu thì dùng khóa dev cố định; đặt sai thì lỗi ở mọi nơi', () => {
    expect(() => totpKeyFromEnv({ NODE_ENV: 'production' })).toThrow(/TOTP_ENC_KEY/);
    const dev = totpKeyFromEnv({ NODE_ENV: 'development' });
    expect(dev.key).toHaveLength(32);
    expect(dev.devFallback).toBe(true);
    expect(totpKeyFromEnv({ NODE_ENV: 'test' }).key.equals(dev.key)).toBe(true);
    expect(() => totpKeyFromEnv({ NODE_ENV: 'development', TOTP_ENC_KEY: 'ngan' })).toThrow(/TOTP_ENC_KEY/);
    const set = totpKeyFromEnv({ NODE_ENV: 'production', TOTP_ENC_KEY: KEY.toString('base64') });
    expect(set.key.equals(KEY)).toBe(true);
    expect(set.devFallback).toBe(false);
  });
});
