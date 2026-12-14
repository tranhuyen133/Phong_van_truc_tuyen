import { LoginAttempts } from './login-attempts.js';

describe('LoginAttempts', () => {
  it('khóa sau 10 lần sai trong 15 phút, mở lại khi hết cửa sổ hoặc khi đăng nhập đúng', () => {
    let now = 0;
    const a = new LoginAttempts(() => now);
    for (let i = 0; i < 9; i++) a.fail('k');
    expect(a.isLocked('k')).toBe(false);
    a.fail('k');
    expect(a.isLocked('k')).toBe(true);
    expect(a.isLocked('khac')).toBe(false);
    now = 15 * 60 * 1000 + 1;
    expect(a.isLocked('k')).toBe(false);
    for (let i = 0; i < 10; i++) a.fail('k');
    a.clear('k');
    expect(a.isLocked('k')).toBe(false);
  });
});
