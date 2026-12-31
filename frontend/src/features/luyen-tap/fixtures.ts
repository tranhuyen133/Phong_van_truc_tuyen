import type { Feedback, SessionDetail, SessionSummary, Track } from '@/lib/api';

export const me = { id: 'u1', email: 'lan@devmail.vn', name: 'Trần Lan', role: 'JOB_SEEKER' as const, emailVerified: true };

export const tracks: Track[] = [
  {
    id: 't-be',
    industry: 'it',
    slug: 'backend',
    nameVi: 'Lập trình viên Backend',
    nameEn: 'Backend Developer',
    levels: ['intern', 'fresher', 'junior'],
    codeRound: true,
    criteria: [],
  },
  {
    id: 't-fe',
    industry: 'it',
    slug: 'frontend',
    nameVi: 'Lập trình viên Frontend',
    nameEn: 'Frontend Developer',
    levels: ['intern', 'fresher', 'junior'],
    codeRound: true,
    criteria: [],
  },
];

export function session(over: Partial<SessionDetail> = {}): SessionDetail {
  return {
    id: 's1',
    mode: 'VERBAL',
    codeLanguage: null,
    track: { id: 't-be', slug: 'backend', nameVi: 'Lập trình viên Backend', nameEn: 'Backend Developer' },
    level: 'fresher',
    language: 'vi',
    mainQuestionCount: 3,
    hasJd: false,
    hasResume: false,
    status: 'IN_PROGRESS',
    currentQuestion: 1,
    startedAt: '2026-12-12T03:00:00.000Z',
    endedAt: null,
    turns: [
      { seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1, text: 'REST là gì?', createdAt: '2026-12-12T03:00:00.000Z' },
    ],
    ...over,
  };
}

export const summaries: SessionSummary[] = [
  {
    id: 's2',
    mode: 'VERBAL',
    trackName: 'Lập trình viên Backend',
    level: 'fresher',
    language: 'vi',
    mainQuestionCount: 5,
    status: 'COMPLETED',
    startedAt: '2026-12-12T03:00:00.000Z',
    endedAt: '2026-12-12T03:20:00.000Z',
    averageScore: 2.8,
  },
  {
    id: 's1',
    mode: 'VERBAL',
    trackName: 'Lập trình viên Frontend',
    level: 'junior',
    language: 'en',
    mainQuestionCount: 3,
    status: 'IN_PROGRESS',
    startedAt: '2026-12-11T03:00:00.000Z',
    endedAt: null,
    averageScore: null,
  },
];

export const feedback: Feedback = {
  sessionId: 's1',
  mode: 'VERBAL',
  submission: null,
  trackName: 'Lập trình viên Backend',
  level: 'fresher',
  averageScore: 2.5,
  ratings: [
    {
      criterionKey: 'communication',
      name: 'Giao tiếp',
      description: 'Rõ ràng',
      score: 3,
      reason: 'Trả lời đúng trọng tâm.',
      evidence: 'Là kiểu thiết kế API.',
    },
    {
      criterionKey: 'fundamentals',
      name: 'Kiến thức nền',
      description: 'Đúng khái niệm',
      score: 2,
      reason: 'Chưa nêu ràng buộc của REST.',
      evidence: 'Là kiểu thiết kế API.',
    },
  ],
  strengths: ['Ngắn gọn'],
  improvements: ['Nêu ví dụ cụ thể', 'Giải thích ràng buộc REST', 'Nói về mã trạng thái HTTP'],
  createdAt: '2026-12-12T03:20:00.000Z',
};
