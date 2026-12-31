import { describe, expect, it } from 'vitest';
import type { InterviewListItem } from '@/lib/api';
import { canEnter, dayCards, vnDay } from './lich-format';

const at = (time: string, day = '2027-01-05') => new Date(`${day}T${time}:00+07:00`);
const item = (id: string, time: string, durationMin = 60) => ({ id, startsAt: at(time).toISOString(), durationMin }) as InterviewListItem;

describe('vnDay: ngày theo giờ Việt Nam, dù máy đặt múi giờ nào', () => {
  it.each([
    ['2027-01-05T16:59:00.000Z', '2027-01-05'],
    ['2027-01-05T17:00:00.000Z', '2027-01-06'],
  ])('%s → %s', (iso, day) => {
    expect(vnDay(Date.parse(iso))).toBe(day);
  });
});

describe('canEnter: từ 10 phút trước giờ hẹn tới hết buổi', () => {
  const i = item('a', '14:00');
  it.each([
    ['13:49', false],
    ['13:50', true],
    ['14:30', true],
    ['14:59', true],
    ['15:00', false],
  ])('%s → %s', (time, want) => {
    expect(canEnter(i, at(time).getTime())).toBe(want);
  });
});

describe('dayCards: nhãn từng buổi', () => {
  const labels = (items: InterviewListItem[], time: string) => dayCards(items, at(time).getTime()).map((c) => c.label);

  it('đã kết thúc, đang diễn ra, buổi kế tiếp, rồi theo buổi trong ngày', () => {
    const items = [item('a', '08:00'), item('b', '10:00', 45), item('c', '11:30', 30), item('d', '14:00'), item('e', '18:00')];
    expect(labels(items, '10:15')).toEqual(['Đã kết thúc', 'Đang diễn ra', 'Sắp tới', 'Chiều nay', 'Tối nay']);
    expect(labels(items, '07:00')).toEqual(['Sắp tới', 'Sáng nay', 'Sáng nay', 'Chiều nay', 'Tối nay']);
  });

  it('hai buổi cùng giờ kế tiếp đều là "Sắp tới"', () => {
    expect(labels([item('a', '14:00'), item('b', '14:00')], '09:00')).toEqual(['Sắp tới', 'Sắp tới']);
  });
});
