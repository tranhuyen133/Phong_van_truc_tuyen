import { describe, expect, it } from 'vitest';
import { ACTION_LABEL, defaultRange, shortId, vnDateTime } from './nhat-ky-format';

describe('Định dạng nhật ký quản trị (FR-46)', () => {
  it('vnDateTime: giờ Việt Nam, dd/MM/yyyy HH:mm', () => {
    expect(vnDateTime('2026-12-15T17:05:00.000Z')).toBe('16/12/2026 00:05');
    expect(vnDateTime('2026-01-01T02:30:00.000Z')).toBe('01/01/2026 09:30');
  });

  it('defaultRange: 30 ngày gần nhất theo giờ VN, tính cả hôm nay', () => {
    // 2026-12-16 18:00 UTC = 2026-12-17 01:00 giờ VN.
    expect(defaultRange(new Date('2026-12-16T18:00:00.000Z'))).toEqual({ from: '2026-11-18', to: '2026-12-17' });
  });

  it('shortId: 8 ký tự đầu', () => {
    expect(shortId('3f2a1b9c-1111-4222-8333-444455556666')).toBe('3f2a1b9c');
  });

  it('có nhãn tiếng Việt cho đủ 15 loại thao tác', () => {
    expect(Object.keys(ACTION_LABEL)).toHaveLength(15);
    expect(ACTION_LABEL.PRO_GRANT.label).toBe('Cấp Pro');
    expect(ACTION_LABEL.USER_ROLE_CHANGE.label).toBe('Đổi vai trò');
  });
});
