import { monthKeyVn, monthRangeVn, msUntilNextVnTime, nextMonthKey, vnClock, vnDay } from './vn-time.js';

describe('msUntilNextVnTime (tiêu chí 36)', () => {
  const GIO = 60 * 60 * 1000;
  it('02:59 giờ VN → còn 60 giây tới 03:00', () => {
    expect(msUntilNextVnTime(new Date('2026-12-14T19:59:00Z'), 3)).toBe(60_000);
  });
  it('đúng 03:00 giờ VN → hẹn 03:00 hôm sau (24 giờ)', () => {
    expect(msUntilNextVnTime(new Date('2026-12-14T20:00:00Z'), 3)).toBe(24 * GIO);
  });
  it('03:00:01 giờ VN → 24 giờ − 1 giây', () => {
    expect(msUntilNextVnTime(new Date('2026-12-14T20:00:01Z'), 3)).toBe(24 * GIO - 1000);
  });
  it('qua nửa đêm UTC nhưng vẫn cùng ngày VN: 23:30 UTC = 06:30 VN → còn 20 giờ 30 phút', () => {
    expect(msUntilNextVnTime(new Date('2026-12-14T23:30:00Z'), 3)).toBe(20.5 * GIO);
  });
});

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
