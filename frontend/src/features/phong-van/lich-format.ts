import type { BadgeTone } from '@/components/ui/badge';
import type { InterviewListItem } from '@/lib/api';

const MIN_MS = 60_000;
const VN_MS = 7 * 60 * MIN_MS;
/** "Vào phòng" hiện từ 10 phút trước giờ hẹn. */
const ENTER_BEFORE_MS = 10 * MIN_MS;

/** Ngày 'YYYY-MM-DD' theo giờ Việt Nam. */
export const vnDay = (now: number) => new Date(now + VN_MS).toISOString().slice(0, 10);

const startOf = (i: InterviewListItem) => Date.parse(i.startsAt);
const endOf = (i: InterviewListItem) => startOf(i) + i.durationMin * MIN_MS;

export const canEnter = (i: InterviewListItem, now: number) => now >= startOf(i) - ENTER_BEFORE_MS && now < endOf(i);

export interface DayCard {
  item: InterviewListItem;
  label: string;
  tone: BadgeTone;
  ongoing: boolean;
}

/** Nhãn từng buổi trong ngày, tính theo đồng hồ đang chạy chứ không theo trạng thái lúc tải trang. */
export function dayCards(items: InterviewListItem[], now: number): DayCard[] {
  const next = Math.min(...items.map(startOf).filter((s) => s > now));
  return items.map((item) => {
    const start = startOf(item);
    if (now >= endOf(item)) return { item, label: 'Đã kết thúc', tone: 'neutral', ongoing: false };
    if (now >= start) return { item, label: 'Đang diễn ra', tone: 'accent', ongoing: true };
    if (start === next) return { item, label: 'Sắp tới', tone: 'primary', ongoing: false };
    const hour = new Date(start + VN_MS).getUTCHours();
    return { item, label: hour < 12 ? 'Sáng nay' : hour < 18 ? 'Chiều nay' : 'Tối nay', tone: 'neutral', ongoing: false };
  });
}
