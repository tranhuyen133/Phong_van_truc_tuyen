/** Token đăng nhập. Ghi nhớ → localStorage (giữ lâu); không ghi nhớ → sessionStorage (mất khi đóng trình duyệt). */
const KEY = 'interviewhub.token';

export function saveToken(token: string, remember = true): void {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(KEY, token);
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
}

export function clearToken(): void {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
}

/** Trang mặc định sau khi đăng nhập. Tạm là /tai-khoan; đổi sang /trang-chu khi có trang đó (spec Q3). */
export const TRANG_SAU_DANG_NHAP = '/tai-khoan';

/** Chỉ nhận đường dẫn nội bộ ("/..."), chặn chuyển hướng ra trang ngoài như "//x.com", "https://x.com", "/\x.com". */
export function safeNext(path: string | null | undefined): string {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return TRANG_SAU_DANG_NHAP;
  return path;
}
