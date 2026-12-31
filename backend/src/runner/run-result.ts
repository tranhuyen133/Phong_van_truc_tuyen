/** Kết quả chạy một test (output thô; so với đáp án là việc của backend). */
export type RunStatus = 'OK' | 'RUNTIME_ERROR' | 'TIMEOUT' | 'MEMORY_LIMIT' | 'OUTPUT_LIMIT';

export interface RunResult {
  status: RunStatus;
  stdout: string;
  stderr: string;
  timeMs: number;
  truncated: boolean;
}
