import type { Activity, Progress, ProgressPoint, Score } from '@/lib/api';

export const me = { id: 'u1', email: 'lan@devmail.vn', name: 'Trần Lan', role: 'JOB_SEEKER' as const, emailVerified: true };

const criteria = [
  { key: 'problem_solving', name: 'Giải quyết vấn đề' },
  { key: 'fundamentals', name: 'Kiến thức nền tảng' },
  { key: 'communication', name: 'Giao tiếp' },
  { key: 'experience_depth', name: 'Độ sâu kinh nghiệm' },
];

const point = (n: number, date: string, s: [Score, Score, Score, Score], durationSec = 1200): ProgressPoint => ({
  sessionId: `s${n}`,
  date,
  level: 'fresher',
  averageScore: s.reduce((a, b) => a + b, 0) / 4,
  durationSec,
  scores: Object.fromEntries(criteria.map((c, i) => [c.key, s[i]])),
});

export function progress(over: Partial<Progress> = {}): Progress {
  return {
    track: { id: 't-be', slug: 'backend', nameVi: 'Lập trình viên Backend', nameEn: 'Backend Developer' },
    practicedTracks: [{ id: 't-be', slug: 'backend', nameVi: 'Lập trình viên Backend', sessions: 3 }],
    criteria,
    points: [
      point(1, '2026-12-01', [2, 2, 3, 1]),
      point(2, '2026-12-03', [3, 2, 3, 2], 6000),
      point(3, '2026-12-07', [4, 1, 3, 2]),
    ],
    summary: {
      latestAverage: 2.5,
      firstAverage: 2,
      perCriterion: [
        { key: 'problem_solving', latest: 4, change: 2 },
        { key: 'fundamentals', latest: 1, change: -1 },
        { key: 'communication', latest: 3, change: 0 },
        { key: 'experience_depth', latest: 2, change: 1 },
      ],
      strongest: 'problem_solving',
      weakest: 'fundamentals',
      latestStrengths: ['Trình bày có cấu trúc'],
      latestImprovements: ['Kể dự án kèm số liệu', 'Ôn chi phí của index', 'Nói rõ giả định'],
    },
    ...over,
  };
}

export const emptyProgress: Progress = {
  track: null,
  practicedTracks: [],
  criteria: [],
  points: [],
  summary: {
    latestAverage: null,
    firstAverage: null,
    perCriterion: [],
    strongest: null,
    weakest: null,
    latestStrengths: [],
    latestImprovements: [],
  },
};

export function activity(): Activity {
  const days: Activity['days'] = [];
  const end = Date.parse('2026-12-12T00:00:00Z');
  for (let i = 139; i >= 0; i--) {
    days.push({ date: new Date(end - i * 86_400_000).toISOString().slice(0, 10), count: i < 2 ? 1 : 0 });
  }
  return { days, totalSessions: 2, currentStreak: 2, longestStreak: 4 };
}
