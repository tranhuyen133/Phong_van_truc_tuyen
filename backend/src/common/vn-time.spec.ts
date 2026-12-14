import { monthKeyVn, monthRangeVn, nextMonthKey, vnClock, vnDay } from './vn-time.js';

describe('giờ Việt Nam (vn-time)', () => {
  it('vnDay: ngày theo giờ VN ở ranh giới nửa đêm', () => {
    expect(vnDay(new Date('2026-12-14T16:59:59.000Z'))).toBe('2026-12-14');
    expect(vnDay(new Date('2026-12-14T17:00:00.000Z'))).toBe('2026-12-15');
  });

  it('monthKeyVn: ngày 1 của tháng theo giờ VN', () => {
    expect(monthKeyVn(new Date('2026-11-30T16:59:59.000Z'))).toBe('2026-11-01');
    expect(monthKeyVn(new Date('2026-11-30T17:00:00.000Z'))).toBe('2026-12-01');
  });

  it('nextMonthKey: tháng kế tiếp, kể cả sang năm', () => {
    expect(nextMonthKey('2026-11-01')).toBe('2026-12-01');
    expect(nextMonthKey('2026-12-01')).toBe('2027-01-01');
  });

  it('monthRangeVn: [00:00 ngày 1 giờ VN, 00:00 ngày 1 tháng sau giờ VN) đổi về UTC', () => {
    expect(monthRangeVn(new Date('2026-12-14T05:00:00.000Z'))).toEqual({
      month: '2026-12-01',
      gte: new Date('2026-11-30T17:00:00.000Z'),
      lt: new Date('2026-12-31T17:00:00.000Z'),
    });
    expect(monthRangeVn(new Date('2026-12-31T17:00:00.000Z')).month).toBe('2027-01-01');
  });

  it('vnClock: Date đã cộng 7 giờ để đọc bằng getUTC*', () => {
    expect(vnClock(new Date('2026-12-14T14:05:00.000Z')).getUTCHours()).toBe(21);
  });
});
