import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import type { RunResult } from './run-result.js';
import { dockerRunArgs, LIMITS, type SandboxLanguage } from './sandbox-args.js';

/** Xóa hẳn container (giết cả tiến trình con bên trong). Lỗi "không tồn tại" bỏ qua. */
function removeContainer(name: string): Promise<void> {
  return new Promise((resolve) => execFile('docker', ['rm', '-f', name], () => resolve()));
}

/**
 * Chạy một đoạn code với một input trong container mới, xong là xóa.
 * Quá giờ, hoặc in quá giới hạn → xóa container ngay. Docker không chạy được (mã 125–127) → ném lỗi (runner trả 500).
 */
export function dockerExecutor(language: SandboxLanguage, code: string, input: string): Promise<RunResult> {
  const name = `runner-${randomUUID()}`;
  const started = Date.now();

  return new Promise((resolve, reject) => {
    const child = spawn('docker', dockerRunArgs(language, code, name), { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let truncated = false;
    let timedOut = false;
    let killing: Promise<void> | null = null;
    const kill = () => (killing ??= removeContainer(name));

    const timer = setTimeout(() => {
      timedOut = true;
      void kill();
    }, LIMITS.wallMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (truncated) return;
      stdout += chunk.toString('utf8');
      if (Buffer.byteLength(stdout) > LIMITS.outputBytes) {
        stdout = Buffer.from(stdout).subarray(0, LIMITS.outputBytes).toString('utf8');
        truncated = true;
        void kill();
      }
    });
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < LIMITS.stderrBytes) stderr = (stderr + chunk.toString('utf8')).slice(0, LIMITS.stderrBytes);
    });
    child.stdin.on('error', () => {
      /* chương trình không đọc hết stdin rồi thoát: bỏ qua EPIPE */
    });
    child.stdin.end(input);

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (exitCode) => {
      clearTimeout(timer);
      const timeMs = Date.now() - started;
      void (killing ?? Promise.resolve()).then(() => {
        if (timedOut) return resolve({ status: 'TIMEOUT', stdout, stderr, timeMs, truncated });
        if (truncated) return resolve({ status: 'OUTPUT_LIMIT', stdout, stderr, timeMs, truncated });
        if (exitCode === 0) return resolve({ status: 'OK', stdout, stderr, timeMs, truncated });
        if (exitCode === 137) return resolve({ status: 'MEMORY_LIMIT', stdout, stderr, timeMs, truncated });
        if (exitCode === 125 || exitCode === 126 || exitCode === 127) {
          return reject(new Error(`docker run thất bại (mã ${exitCode})`));
        }
        resolve({ status: 'RUNTIME_ERROR', stdout, stderr, timeMs, truncated });
      });
    });
  });
}
