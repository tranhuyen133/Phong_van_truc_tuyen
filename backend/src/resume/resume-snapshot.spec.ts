import { MAX_SNAPSHOT, resumeHighlight, resumeSnapshot } from './resume-text.js';

const e = {
  summary: 'Backend fresher.',
  experience: ['Thực tập Node.js 6 tháng'],
  projects: ['API đặt hàng 2.000 đơn/ngày', 'Bot Telegram'],
  skills: ['TypeScript', 'Docker'],
  education: [],
};

describe('resumeSnapshot (FR-39: bản chép CV cho buổi)', () => {
  it('đúng thứ tự tóm tắt, kinh nghiệm, dự án, kỹ năng, học vấn; bỏ mục rỗng; mỗi dòng "- "', () => {
    expect(resumeSnapshot(e)).toBe(
      [
        'Tóm tắt: Backend fresher.',
        'Kinh nghiệm:',
        '- Thực tập Node.js 6 tháng',
        'Dự án:',
        '- API đặt hàng 2.000 đơn/ngày',
        '- Bot Telegram',
        'Kỹ năng:',
        '- TypeScript',
        '- Docker',
      ].join('\n'),
    );
  });

  it(`cắt ở ${MAX_SNAPSHOT} ký tự`, () => {
    const big = { ...e, experience: Array.from({ length: 20 }, () => 'x'.repeat(400)) };
    expect(resumeSnapshot(big).length).toBe(MAX_SNAPSHOT);
  });

  it('CV trống hết → chuỗi rỗng', () => {
    expect(resumeSnapshot({ summary: '', experience: [], projects: [], skills: [], education: [] })).toBe('');
  });
});

describe('resumeHighlight (dòng AI giả nhắc tới)', () => {
  it('ưu tiên dự án đầu tiên, không có thì kinh nghiệm đầu tiên, không có thì null', () => {
    expect(resumeHighlight(resumeSnapshot(e))).toBe('API đặt hàng 2.000 đơn/ngày');
    expect(resumeHighlight(resumeSnapshot({ ...e, projects: [] }))).toBe('Thực tập Node.js 6 tháng');
    expect(resumeHighlight(resumeSnapshot({ ...e, projects: [], experience: [] }))).toBeNull();
  });
});
