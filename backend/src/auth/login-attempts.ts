const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 10;

/**
 * Đếm lần đăng nhập sai theo email + IP, trong bộ nhớ (một máy chủ là đủ; khởi động lại thì đếm lại).
 * Quá `maxFails` lần sai (mặc định 10) trong 15 phút → khóa tới khi lần sai cũ nhất ra khỏi cửa sổ.
 * 2FA dùng 5 lần, đếm theo tài khoản (specs/xac-thuc-2-lop).
 */
export class LoginAttempts {
  private readonly fails = new Map<string, number[]>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly maxFails = MAX_FAILS,
  ) {}

  isLocked(key: string): boolean {
    return this.recent(key).length >= this.maxFails;
  }

  fail(key: string): void {
    const list = this.recent(key);
    list.push(this.now());
    this.fails.set(key, list);
    // Dọn bớt khóa cũ để bộ nhớ không phình mãi.
    if (this.fails.size > 10_000) {
      for (const k of this.fails.keys()) if (this.recent(k).length === 0) this.fails.delete(k);
    }
  }

  clear(key: string): void {
    this.fails.delete(key);
  }

  private recent(key: string): number[] {
    const since = this.now() - WINDOW_MS;
    return (this.fails.get(key) ?? []).filter((t) => t > since);
  }
}
