import type { ResumeDetail, ResumeDetails, ResumeSummary, SavedJob } from '@/lib/api';

export function summary(over: Partial<ResumeSummary> = {}): ResumeSummary {
  return {
    id: 'r1',
    title: 'CV Backend',
    confirmedAt: '2026-12-10T03:00:00.000Z',
    createdAt: '2026-12-10T02:00:00.000Z',
    updatedAt: '2026-12-10T03:00:00.000Z',
    savedJob: null,
    latestScore: null,
    ...over,
  };
}

export function savedJob(over: Partial<SavedJob> = {}): SavedJob {
  return {
    id: 'j1',
    title: 'Backend Engineer (Go)',
    company: 'FinPay',
    jdText: 'Cần Go, Kafka, Redis.',
    updatedAt: '2026-12-10T03:00:00.000Z',
    resumeCount: 0,
    ...over,
  };
}

export function details(over: Partial<ResumeDetails> = {}): ResumeDetails {
  return {
    fullName: 'Trần Thị Lan',
    targetRole: 'Backend Developer',
    summary: 'Backend fresher, 6 tháng thực tập.',
    experience: [
      { company: 'ABC', role: 'Thực tập Node.js', period: '6 tháng', bullets: ['Viết API', 'Viết test'], check: null },
      {
        company: 'TechCorp',
        role: 'Junior',
        period: '07/22? – 02/24',
        bullets: ['Đồng bộ đơn hàng'],
        check: { reason: 'Mốc thời gian không rõ', quote: 'TechCorp – Junior 07/22? – 02/24' },
      },
    ],
    projects: [{ name: 'API đặt hàng', tech: 'NestJS', result: '', check: null }],
    education: [{ school: 'ĐH Bách khoa', major: 'CNTT', period: '2020–2024', gpa: '3.4/4', check: null }],
    certificates: [{ name: 'TOEIC 820', year: '', check: { reason: 'Chưa thấy năm cấp', quote: 'TOEIC 820' } }],
    skills: ['TypeScript', 'Docker'],
    languages: ['Tiếng Anh'],
    ...over,
  };
}

export function detail(over: Partial<ResumeDetail> = {}): ResumeDetail {
  return {
    ...summary({ confirmedAt: null }),
    text: 'Trần Thị Lan – Backend\nĐiện thoại: [đã ẩn]\nKinh nghiệm: Thực tập Node.js 6 tháng\nTechCorp – Junior 07/22? – 02/24\nTOEIC 820',
    details: details(),
    contact: { email: 'lan@vidu.test', phone: '0900 000 001', location: '', link: '' },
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
