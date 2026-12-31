import { interviewIcs, type IcsEvent } from './ics.js';

const EVENT: IcsEvent = {
  id: 'b1',
  sequence: 0,
  stamp: new Date('2027-01-01T00:00:00.000Z'),
  startsAt: new Date('2027-01-05T07:00:00.000Z'),
  durationMin: 60,
  title: 'Phỏng vấn Backend, vòng 1; kỹ thuật',
  description: 'Dòng một\nDòng hai',
  url: 'https://meet.vd.vn/abc',
  organizer: { name: 'Trần "Minh"', email: 'minh@vd.vn' },
};
/** Nối lại các dòng đã gập theo RFC 5545. */
const unfold = (s: string) => s.replace(/\r\n /g, '');

describe('interviewIcs', () => {
  it('đủ trường bắt buộc, giờ UTC, mã sự kiện cố định theo buổi', () => {
    const lines = unfold(interviewIcs(EVENT)).split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toEqual(
      expect.arrayContaining([
        'VERSION:2.0',
        'METHOD:PUBLISH',
        'UID:b1@phong-van',
        'SEQUENCE:0',
        'DTSTAMP:20270101T000000Z',
        'DTSTART:20270105T070000Z',
        'DTEND:20270105T080000Z',
        'STATUS:CONFIRMED',
        'URL:https://meet.vd.vn/abc',
      ]),
    );
    expect(lines.slice(-2)).toEqual(['END:VCALENDAR', '']);
  });

  it('thoát dấu phẩy, chấm phẩy, gạch chéo, xuống dòng; bỏ nháy kép trong tên người tổ chức', () => {
    const s = unfold(interviewIcs({ ...EVENT, title: 'a\\b, c; d' }));
    expect(s).toContain('SUMMARY:a\\\\b\\, c\\; d\r\n');
    expect(s).toContain('DESCRIPTION:Dòng một\\nDòng hai\r\n');
    expect(s).toContain('ORGANIZER;CN="Trần Minh":mailto:minh@vd.vn\r\n');
  });

  it('không chèn được dòng mới qua tiêu đề (chống tiêm trường)', () => {
    const s = interviewIcs({ ...EVENT, title: 'x\r\nATTENDEE:mailto:la@vd.vn' });
    expect(s).not.toMatch(/^ATTENDEE/m);
  });

  it('mỗi dòng tối đa 75 byte, không cắt giữa ký tự có dấu', () => {
    const s = interviewIcs({ ...EVENT, description: 'ưởng '.repeat(80) });
    for (const line of s.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(unfold(s)).toContain(`DESCRIPTION:${'ưởng '.repeat(80)}`);
    expect(s).not.toContain('\uFFFD');
  });

  it('không có người tổ chức thì bỏ dòng ORGANIZER', () => {
    expect(interviewIcs({ ...EVENT, organizer: null })).not.toContain('ORGANIZER');
  });
});
