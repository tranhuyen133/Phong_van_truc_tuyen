/** Ngôn ngữ chạy được trong sandbox (spec vong-code: Python 3.12, Node 20). */
export type SandboxLanguage = 'python' | 'javascript';

export const SANDBOX_LANGUAGES: Record<SandboxLanguage, { image: string; cmd: [string, string] }> = {
  python: { image: 'interview-sandbox-python:1', cmd: ['python3', '-c'] },
  javascript: { image: 'interview-sandbox-node:1', cmd: ['node', '-e'] },
};

export function isSandboxLanguage(v: unknown): v is SandboxLanguage {
  return v === 'python' || v === 'javascript';
}

/** Giới hạn mỗi lần chạy một test (spec vong-code mục Giới hạn). */
export const LIMITS = {
  cpuSeconds: 3,
  wallMs: 5_000,
  memoryMb: 256,
  outputBytes: 64 * 1024,
  stderrBytes: 8 * 1024,
  codeChars: 20_000,
  maxInputs: 20,
  inputBytes: 64 * 1024,
} as const;

/**
 * Tham số `docker run` cho một lần chạy: không mạng, hệ thống file chỉ đọc (trừ /tmp nhỏ), user 1000, bỏ mọi quyền,
 * giới hạn RAM/CPU/số tiến trình. Code là một tham số riêng (không đi qua shell), input đưa qua stdin (`-i`).
 */
export function dockerRunArgs(language: SandboxLanguage, code: string, name: string): string[] {
  const { image, cmd } = SANDBOX_LANGUAGES[language];
  return [
    'run', '--rm', '-i',
    '--name', name,
    '--network', 'none',
    '--read-only',
    '--tmpfs', '/tmp:rw,size=16m',
    '--memory', `${LIMITS.memoryMb}m`, '--memory-swap', `${LIMITS.memoryMb}m`,
    '--cpus', '0.5',
    '--pids-limit', '64',
    '--ulimit', `cpu=${LIMITS.cpuSeconds}`,
    '--user', '1000:1000',
    '--cap-drop', 'ALL',
    '--security-opt', 'no-new-privileges',
    image, cmd[0], cmd[1], code,
  ];
}
