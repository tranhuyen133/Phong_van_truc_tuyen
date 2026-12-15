import type { CodeProblem, RunOutcome, SessionDetail } from '@/lib/api';
import { session } from '../luyen-tap/fixtures';

export function codeSession(over: Partial<SessionDetail> = {}): SessionDetail {
  return session({ mode: 'CODE', codeLanguage: 'python', mainQuestionCount: 3, currentQuestion: 0, turns: [], ...over });
}

export function problem(over: Partial<CodeProblem> = {}): CodeProblem {
  return {
    title: 'Tổng hai số',
    bodyMd: 'Đọc hai số nguyên a, b. In ra a + b.',
    difficulty: 'EASY',
    language: 'python',
    starterCode: 'a, b = map(int, input().split())\n',
    publicTests: [
      { input: '1 2', expectedOutput: '3' },
      { input: '-5 5', expectedOutput: '0' },
    ],
    hiddenTestCount: 2,
    runsUsed: 0,
    runsLimit: 30,
    // Còn 30 phút.
    deadlineAt: new Date(Date.now() + 30 * 60_000).toISOString(),
    submission: null,
    lastRunCode: null,
    lastRun: null,
    ...over,
  };
}

export const runOutcome: RunOutcome = {
  kind: 'RUN',
  passed: 1,
  total: 2,
  createdAt: '2026-12-15T03:10:00.000Z',
  results: [
    { hidden: false, input: '1 2', expectedOutput: '3', stdout: '3\n', stderr: '', status: 'PASSED', timeMs: 41, truncated: false },
    {
      hidden: false,
      input: '-5 5',
      expectedOutput: '0',
      stdout: '',
      stderr: 'ValueError: bad input',
      status: 'RUNTIME_ERROR',
      timeMs: 38,
      truncated: false,
    },
  ],
};

export const submitOutcome: RunOutcome = {
  kind: 'SUBMIT',
  passed: 3,
  total: 4,
  createdAt: '2026-12-15T03:20:00.000Z',
  results: [
    { hidden: false, input: '1 2', expectedOutput: '3', stdout: '3\n', stderr: '', status: 'PASSED', timeMs: 40, truncated: false },
    { hidden: false, input: '-5 5', expectedOutput: '0', stdout: '0\n', stderr: '', status: 'PASSED', timeMs: 40, truncated: false },
    { hidden: true, status: 'PASSED', timeMs: 39 },
    { hidden: true, status: 'TIMEOUT', timeMs: 5000 },
  ],
};
