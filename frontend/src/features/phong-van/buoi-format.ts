import type { BadgeTone } from '@/components/ui/badge';
import type { InterviewInviteState, InterviewRole, InterviewStatus } from '@/lib/api';
import { vnDateTime } from '../quan-tri/nhat-ky-format';

const MIN_MS = 60_000;
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export const CANDIDATES_HREF = '/phong-van/ung-vien';
export const NEW_INTERVIEW_HREF = '/phong-van/buoi/moi';
export const interviewHref = (id: string) => `/phong-van/buoi/${id}`;

export const STATUS_LABEL: Record<InterviewStatus, { label: string; tone: BadgeTone }> = {
  SCHEDULED: { label: 'Đã lên lịch', tone: 'primary' },
  ONGOING: { label: 'Đang diễn ra', tone: 'accent' },
  ENDED: { label: 'Đã kết thúc', tone: 'neutral' },
};
export const INVITE_LABEL: Record<InterviewInviteState, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Chờ xác nhận', tone: 'accent' },
  ACCEPTED: { label: 'Đã xác nhận', tone: 'success' },
  DECLINED: { label: 'Đã từ chối', tone: 'error' },
};
export const ROLE_LABEL: Record<InterviewRole, { label: string; tone: BadgeTone }> = {
  HOST: { label: 'Chủ trì', tone: 'primary' },
  INTERVIEWER: { label: 'Phỏng vấn viên', tone: 'accent' },
  OBSERVER: { label: 'Quan sát viên', tone: 'neutral' },
};

/** 'Thứ Ba, 05/01/2027' theo giờ Việt Nam. */
export function dayLabel(iso: string): string {
  const [day] = vnDateTime(iso).split(' ');
  const [d, m, y] = day.split('/').map(Number);
  return `${WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${day}`;
}

/** '14:00–15:30' theo giờ Việt Nam. */
export function timeRange(iso: string, durationMin: number): string {
  const time = (ms: number) => vnDateTime(new Date(ms).toISOString()).slice(-5);
  const start = Date.parse(iso);
  return `${time(start)}–${time(start + durationMin * MIN_MS)}`;
}

/** Ô ngày và ô giờ luôn hiểu là giờ Việt Nam, dù máy người dùng đặt múi giờ nào. */
export const startsAtIso = (date: string, time: string) => `${date}T${time}:00+07:00`;

/** Đổi chỗ với phần tử liền kề; ra ngoài mép thì giữ nguyên. */
export function moveItem<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const to = index + delta;
  if (to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** 'Còn 25 phút' / 'Còn 3 giờ' / 'Còn 3 ngày'; đã tới giờ thì null. */
export function countdown(startsAt: string, now: number): string | null {
  const minutes = Math.ceil((Date.parse(startsAt) - now) / MIN_MS);
  if (minutes <= 0) return null;
  if (minutes < 60) return `Còn ${minutes} phút`;
  if (minutes < 48 * 60) return `Còn ${Math.floor(minutes / 60)} giờ`;
  return `Còn ${Math.floor(minutes / (24 * 60))} ngày`;
}
