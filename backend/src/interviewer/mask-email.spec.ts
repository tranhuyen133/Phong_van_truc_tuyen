import { describe, expect, it } from 'vitest';
import { maskEmail } from './mask-email.js';

describe('maskEmail', () => {
  it.each([
    ['lan.moi@devmail.vn', 'la***@devmail.vn'],
    ['lan@devmail.vn', 'l***@devmail.vn'],
    ['a@b.vn', 'a***@b.vn'],
    ['khong-phai-email', '***'],
  ])('%s → %s', (email, masked) => expect(maskEmail(email)).toBe(masked));
});
