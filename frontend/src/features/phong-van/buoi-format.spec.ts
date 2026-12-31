import { describe, expect, it } from 'vitest';
import { countdown, dayLabel, moveItem, startsAtIso, timeRange } from './buoi-format';

describe('buoi-format', () => {
  it('ngày và khoảng giờ theo giờ Việt Nam, kể cả khi qua nửa đêm UTC', () => {
    expect(dayLabel('2027-01-05T07:00:00.000Z')).toBe('Thứ Ba, 05/01/2027');
    expect(dayLabel('2027-01-09T18:00:00.000Z')).toBe('Chủ nhật, 10/01/2027');
    expect(timeRange('2027-01-05T07:00:00.000Z', 90)).toBe('14:00–15:30');
  });

  it('ngày và giờ người dùng chọn được gửi kèm múi giờ Việt Nam', () => {
    expect(startsAtIso('2027-01-05', '14:00')).toBe('2027-01-05T14:00:00+07:00');
  });

  it('đổi chỗ một phần tử, ra ngoài mép thì giữ nguyên', () => {
    expect(moveItem(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });

  it('thời gian còn lại; đã tới giờ thì null', () => {
    const now = Date.parse('2027-01-05T07:00:00.000Z');
    const at = (min: number) => new Date(now + min * 60_000).toISOString();
    expect(countdown(at(25), now)).toBe('Còn 25 phút');
    expect(countdown(at(180), now)).toBe('Còn 3 giờ');
    expect(countdown(at(3 * 24 * 60), now)).toBe('Còn 3 ngày');
    expect(countdown(at(0), now)).toBeNull();
  });
});
