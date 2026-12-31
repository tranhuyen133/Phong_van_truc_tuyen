/** Token đăng nhập. Ghi nhớ → localStorage (giữ lâu); không ghi nhớ → sessionStorage (mất khi đóng trình duyệt). */
const KEY = 'interviewhub.token';

export function saveToken(token: string, remember = true): void {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(KEY, token);
}

/** Thay token (ví dụ sau khi đổi mật khẩu) nhưng giữ nơi lưu cũ: đang ghi nhớ thì localStorage, không thì sessionStorage. */
export function replaceToken(token: string): void {
  saveToken(token, sessionStorage.getItem(KEY) === null);
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
}

export function clearToken(): void {
  localStorage.removeItem(KEY);
  sessionStorage.removeItem(KEY);
}

/** Trang mặc định sau khi đăng nhập (spec buoi-luyen-chu). */
export const TRANG_SAU_DANG_NHAP = '/trang-chu';

/**
 * Trang chính theo vai trò: quản trị về /quan-tri, người tìm việc về /trang-chu (spec quan-tri-chi-phi),
 * phỏng vấn viên tạm về ngân hàng câu hỏi tới khi có bảng điều khiển (spec khong-gian-phong-van-vien).
 */
export function homeFor(role: 'JOB_SEEKER' | 'ADMIN' | 'INTERVIEWER'): string {
  if (role === 'INTERVIEWER') return '/phong-van/cau-hoi';
  return role === 'ADMIN' ? '/quan-tri' : TRANG_SAU_DANG_NHAP;
}

/** Chỉ nhận đường dẫn nội bộ ("/..."), chặn chuyển hướng ra trang ngoài như "//x.com", "https://x.com", "/\x.com". */
export function safeNext(path: string | null | undefined): string {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return TRANG_SAU_DANG_NHAP;
  return path;
}
