/** Dựng file lịch .ics (RFC 5545) cho một buổi phỏng vấn. */
export interface IcsEvent {
  /** Mã buổi: cố định suốt đời buổi, để bản cập nhật sau này đè đúng sự kiện cũ trong lịch của ứng viên. */
  id: string;
  /** Tăng mỗi lần đổi lịch. */
  sequence: number;
  /** Lúc dựng file. */
  stamp: Date;
  startsAt: Date;
  durationMin: number;
  title: string;
  description: string;
  url: string;
  organizer: { name: string; email: string } | null;
}

const MAX_BYTES = 75;

const utc = (d: Date) => `${d.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
const escapeText = (s: string) => s.replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r\n|\r|\n/g, '\\n');

/** Dòng dài hơn 75 byte phải gập: dòng nối bắt đầu bằng một dấu cách. Cắt theo ký tự, không cắt giữa chữ có dấu. */
function fold(line: string): string {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = Buffer.byteLength(ch);
    if (bytes + size > MAX_BYTES) {
      parts.push(current);
      current = ' ';
      bytes = 1;
    }
    current += ch;
    bytes += size;
  }
  return [...parts, current].join('\r\n');
}

/**
 * METHOD:PUBLISH: chỉ thêm vào lịch. Không dùng REQUEST vì Gmail/Outlook sẽ hiện nút trả lời riêng, bấm ở đó hệ thống không biết;
 * ứng viên trả lời ở trang /loi-moi.
 */
export function interviewIcs(e: IcsEvent): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Luyen phong van voi AI//Phong van//VI',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${e.id}@phong-van`,
    `SEQUENCE:${e.sequence}`,
    `DTSTAMP:${utc(e.stamp)}`,
    `DTSTART:${utc(e.startsAt)}`,
    `DTEND:${utc(new Date(e.startsAt.getTime() + e.durationMin * 60_000))}`,
    `SUMMARY:${escapeText(e.title)}`,
    `DESCRIPTION:${escapeText(e.description)}`,
    `LOCATION:${escapeText(e.url)}`,
    `URL:${e.url}`,
    ...(e.organizer ? [`ORGANIZER;CN="${e.organizer.name.replace(/["\p{Cc}]/gu, '')}":mailto:${e.organizer.email}`] : []),
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
