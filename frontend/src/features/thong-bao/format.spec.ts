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

describe('thông báo của phỏng vấn viên (spec trang-thai-va-thong-bao, giai đoạn 2)', () => {
  const about = { candidateName: 'Nguyễn Lan', title: 'Phỏng vấn Backend', startsAt: '2027-01-05T07:00:00.000Z' };
  it.each([
    ['INTERVIEW_ASSIGNED', 'Bạn được thêm vào buổi phỏng vấn Nguyễn Lan lúc 14:00 ngày 05/01/2027.', 'info'],
    ['INVITE_ACCEPTED', 'Nguyễn Lan đã xác nhận tham gia buổi "Phỏng vấn Backend".', 'success'],
    ['INVITE_DECLINED', 'Nguyễn Lan đã từ chối buổi "Phỏng vấn Backend".', 'error'],
    ['INTERVIEW_SOON', 'Buổi phỏng vấn Nguyễn Lan bắt đầu lúc 14:00 ngày 05/01/2027.', 'warning'],
  ] as const)('%s', (type, text, tone) => {
    expect(describeNotification({ ...n(type, 'b1'), interview: about })).toMatchObject({ text, tone, href: '/phong-van/buoi/b1' });
  });

  it('buổi vừa bị xóa: không có tên để nêu, dẫn về lịch', () => {
    expect(describeNotification({ ...n('INTERVIEW_SOON', 'b1'), interview: null })).toMatchObject({
      text: 'Buổi phỏng vấn này không còn.',
      href: '/phong-van/lich',
    });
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
