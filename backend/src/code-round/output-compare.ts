import type { RunResult } from '../runner/run-result.js';

/** Trạng thái một test sau khi so output (spec vong-code). */
export type TestStatus = 'PASSED' | 'WRONG_ANSWER' | 'RUNTIME_ERROR' | 'TIMEOUT' | 'MEMORY_LIMIT' | 'OUTPUT_LIMIT';

/** Bỏ \r, khoảng trắng cuối mỗi dòng và các dòng trống ở cuối; phần còn lại giữ nguyên. */
function normalize(s: string): string {
  return s
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');
}

export function sameOutput(actual: string, expected: string): boolean {
  return normalize(actual) === normalize(expected);
}

export function testStatus(r: RunResult, expected: string): TestStatus {
  if (r.status !== 'OK') return r.status;
  return sameOutput(r.stdout, expected) ? 'PASSED' : 'WRONG_ANSWER';
}
