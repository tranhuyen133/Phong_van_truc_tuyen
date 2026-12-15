import { afterEach, describe, expect, it } from 'vitest';
import { clearToken, getToken, replaceToken, saveToken } from './session';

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

  it('replaceToken giữ nơi lưu cũ: đang ghi nhớ thì vẫn localStorage', () => {
    saveToken('cu', true);
    replaceToken('moi');
    expect(localStorage.getItem('interviewhub.token')).toBe('moi');
    expect(sessionStorage.getItem('interviewhub.token')).toBeNull();
  });

  it('replaceToken giữ nơi lưu cũ: không ghi nhớ thì vẫn sessionStorage', () => {
    saveToken('cu', false);
    replaceToken('moi');
    expect(sessionStorage.getItem('interviewhub.token')).toBe('moi');
    expect(localStorage.getItem('interviewhub.token')).toBeNull();
  });

  it('xóa token ở cả hai nơi', () => {
    localStorage.setItem('interviewhub.token', 'a');
    sessionStorage.setItem('interviewhub.token', 'b');
    clearToken();
    expect(getToken()).toBeNull();
  });
});
