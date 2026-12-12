import { describe, expect, it } from 'vitest';
import { passwordStrength, validateEmail, validateName, validateNewPassword, validatePasswordRequired } from './validation';

describe('validation', () => {
  it('email', () => {
    expect(validateEmail('')).toBe('Vui lòng nhập email');
    expect(validateEmail('  ')).toBe('Vui lòng nhập email');
    expect(validateEmail('abc')).toBe('Email không hợp lệ');
    expect(validateEmail('lan@devmail.vn')).toBeUndefined();
  });

  it('họ tên', () => {
    expect(validateName(' ')).toBe('Vui lòng nhập họ tên');
    expect(validateName('a'.repeat(121))).toBe('Họ tên tối đa 120 ký tự');
    expect(validateName('Lan')).toBeUndefined();
  });

  it('mật khẩu mới: 8–128 ký tự (khớp backend)', () => {
    expect(validateNewPassword('')).toBe('Vui lòng nhập mật khẩu');
    expect(validateNewPassword('1234567')).toBe('Mật khẩu tối thiểu 8 ký tự');
    expect(validateNewPassword('a'.repeat(129))).toBe('Mật khẩu tối đa 128 ký tự');
    expect(validateNewPassword('12345678')).toBeUndefined();
  });

  it('mật khẩu khi đăng nhập chỉ cần không rỗng', () => {
    expect(validatePasswordRequired('')).toBe('Vui lòng nhập mật khẩu');
    expect(validatePasswordRequired('x')).toBeUndefined();
  });

  it('độ mạnh mật khẩu', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abcdefg')).toBe(1);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('abcdefgh1')).toBe(2);
    expect(passwordStrength('Abcdefgh1')).toBe(3);
  });
});
