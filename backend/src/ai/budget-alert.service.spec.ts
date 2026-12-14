import { monthKeyVn } from './budget-alert.service.js';

describe('monthKeyVn', () => {
  it('trả ngày 1 của tháng theo giờ Việt Nam, dạng YYYY-MM-01, đúng ở ranh giới nửa đêm', () => {
    expect(monthKeyVn(new Date('2026-11-30T16:59:59.000Z'))).toBe('2026-11-01'); // 30/11 23:59:59 giờ VN
    expect(monthKeyVn(new Date('2026-11-30T17:00:00.000Z'))).toBe('2026-12-01'); // 01/12 00:00:00 giờ VN
  });

  it('giữa tháng và sang năm mới', () => {
    expect(monthKeyVn(new Date('2026-12-15T05:00:00.000Z'))).toBe('2026-12-01');
    expect(monthKeyVn(new Date('2026-12-31T17:00:00.000Z'))).toBe('2027-01-01'); // 01/01/2027 00:00 giờ VN
  });
});
