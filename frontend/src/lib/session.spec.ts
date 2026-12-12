import { afterEach, describe, expect, it } from 'vitest';
import { clearToken, getToken, saveToken } from './session';

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('session', () => {
  it('lưu, đọc và xóa token', () => {
    expect(getToken()).toBeNull();
    saveToken('abc');
    expect(getToken()).toBe('abc');
    clearToken();
    expect(getToken()).toBeNull();
  });

  it('ghi nhớ đăng nhập: lưu lâu dài (localStorage)', () => {
    saveToken('abc', true);
    expect(localStorage.getItem('interviewhub.token')).toBe('abc');
    expect(sessionStorage.getItem('interviewhub.token')).toBeNull();
  });

  it('không ghi nhớ: chỉ lưu tới khi đóng trình duyệt (sessionStorage)', () => {
    saveToken('abc', false);
    expect(sessionStorage.getItem('interviewhub.token')).toBe('abc');
    expect(localStorage.getItem('interviewhub.token')).toBeNull();
    expect(getToken()).toBe('abc');
  });

  it('xóa token ở cả hai nơi', () => {
    localStorage.setItem('interviewhub.token', 'a');
    sessionStorage.setItem('interviewhub.token', 'b');
    clearToken();
    expect(getToken()).toBeNull();
  });
});
