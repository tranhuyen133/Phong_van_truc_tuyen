import type { ResumeDetail, ResumeSummary } from '@/lib/api';

export function summary(over: Partial<ResumeSummary> = {}): ResumeSummary {
  return {
    id: 'r1',
    title: 'CV Backend',
    confirmedAt: '2026-12-10T03:00:00.000Z',
    createdAt: '2026-12-10T02:00:00.000Z',
    updatedAt: '2026-12-10T03:00:00.000Z',
    ...over,
  };
}

export function detail(over: Partial<ResumeDetail> = {}): ResumeDetail {
  return {
    ...summary({ confirmedAt: null }),
    text: 'Trần Thị Lan – Backend\nĐiện thoại: [đã ẩn]\nKinh nghiệm: Thực tập Node.js 6 tháng',
    extracted: {
      summary: 'Backend fresher, 6 tháng thực tập.',
      experience: ['Thực tập Node.js 6 tháng', 'Gia sư Toán'],
      projects: ['API đặt hàng'],
      skills: ['TypeScript', 'Docker'],
      education: ['ĐH Bách khoa'],
    },
    ...over,
  };
}
