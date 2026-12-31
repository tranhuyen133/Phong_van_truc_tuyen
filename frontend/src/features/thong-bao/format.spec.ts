import { describe, expect, it } from 'vitest';
import type { AppNotification } from '@/lib/api';
import { describeNotification, timeAgo } from './format';

const n = (type: AppNotification['type'], targetId = 's1'): AppNotification => ({
  id: 'n1',
  type,
  targetId,
  readAt: null,
  createdAt: '2026-12-16T03:00:00.000Z',
});

describe('describeNotification (FR-43: chữ do frontend dựng từ loại + id)', () => {
  it.each([
    ['FEEDBACK_READY', 'Nhận xét buổi luyện đã sẵn sàng.', '/luyen-tap/s1/nhan-xet'],
    ['SESSION_ABANDONED', 'Một buổi luyện bị bỏ dở.', '/luyen-tap/s1'],
    ['PAYMENT_SUCCEEDED', 'Thanh toán thành công, Pro đã được kích hoạt.', '/goi'],
    ['PRO_EXPIRING', 'Gói Pro sắp hết hạn (còn dưới 3 ngày).', '/goi'],
    ['PRO_EXPIRED', 'Gói Pro đã hết hạn.', '/goi'],
  ] as const)('%s', (type, text, href) => {
    const d = describeNotification(n(type));
    expect(d.text).toBe(text);
    expect(d.href).toBe(href);
    expect(d.icon).toMatch(/^[a-z_]+$/);
  });

  it.each([
    ['FEEDBACK_READY', 'success'],
    ['SESSION_ABANDONED', 'warning'],
    ['PAYMENT_SUCCEEDED', 'success'],
    ['PRO_EXPIRING', 'warning'],
    ['PRO_EXPIRED', 'error'],
  ] as const)('màu ô biểu tượng của %s: %s', (type, tone) => {
    expect(describeNotification(n(type)).tone).toBe(tone);
  });

  it('id lạ trong đường dẫn được mã hóa', () => {
    expect(describeNotification(n('SESSION_ABANDONED', 'a/b')).href).toBe('/luyen-tap/a%2Fb');
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-12-16T10:00:00.000Z');
  it.each([
    ['2026-12-16T09:59:30.000Z', 'Vừa xong'],
    ['2026-12-16T09:48:00.000Z', '12 phút trước'],
    ['2026-12-16T08:00:00.000Z', '2 giờ trước'],
    ['2026-12-13T10:00:00.000Z', '3 ngày trước'],
    ['2026-12-01T10:00:00.000Z', '01/12/2026'],
  ])('%s → %s', (iso, want) => {
    expect(timeAgo(iso, now)).toBe(want);
  });
});
