import type { BadgeTone } from '@/components/ui/badge';
import { ApiError, type PracticeStatus } from '@/lib/api';

/** Vị trí "Thiết kế hệ thống" (specs/thiet-ke-he-thong): trên màn hình hiện như một loại buổi. */
export const DESIGN_SLUG = 'thiet-ke-he-thong';

const LEVELS: Record<string, string> = { intern: 'Intern', fresher: 'Fresher', junior: 'Junior' };

const LEVEL_HINTS: Record<string, string> = {
  intern: 'Chưa đi làm',
  fresher: 'Dưới 1 năm kinh nghiệm',
  junior: '1–2 năm kinh nghiệm',
};

export function levelHint(level: string): string | undefined {
  return LEVEL_HINTS[level];
}

export function levelLabel(level: string): string {
  return LEVELS[level] ?? level.charAt(0).toUpperCase() + level.slice(1);
}

export const STATUS: Record<PracticeStatus, { label: string; tone: BadgeTone }> = {
  IN_PROGRESS: { label: 'Đang diễn ra', tone: 'accent' },
  COMPLETED: { label: 'Đã chấm', tone: 'success' },
  ABANDONED: { label: 'Bỏ dở', tone: 'neutral' },
};

/** 2.5 → "2,5" (dấu phẩy thập phân kiểu Việt Nam). */
export function formatScore(n: number): string {
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  });
}

/** Giây → "04:15"; từ một giờ trở lên → "1:02:03". */
export function clock(sec: number): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(sec / 3600);
  const rest = `${two(Math.floor((sec % 3600) / 60))}:${two(sec % 60)}`;
  return h > 0 ? `${h}:${rest}` : rest;
}

export function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Không kết nối được máy chủ. Vui lòng thử lại.';
}

/** "Trần Thị Lan" → "Lan" (người Việt gọi bằng tên cuối). */
export function givenName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] ?? fullName;
}

/** Khóa `sessionStorage` giữ thiết lập của buổi (trang thiết lập ghi), để "Thử lại" tạo buổi mới cùng thiết lập (kể cả JD). */
export function setupKey(id: string): string {
  return `luyen-tap:thiet-lap:${id}`;
}
