import { dockerRunArgs, LIMITS, SANDBOX_LANGUAGES } from './sandbox-args.js';

describe('dockerRunArgs (spec vong-code: NFR-16)', () => {
  const args = dockerRunArgs('python', 'print(1)', 'runner-abc');

  it('đủ các rào chắn: không mạng, chỉ đọc, không root, bỏ mọi quyền, giới hạn RAM/CPU/tiến trình', () => {
    const s = args.join(' ');
    expect(args.slice(0, 2)).toEqual(['run', '--rm']);
    expect(s).toContain('--network none');
    expect(s).toContain('--read-only');
    expect(s).toContain('--tmpfs /tmp:rw,size=16m');
    expect(s).toContain(`--memory ${LIMITS.memoryMb}m --memory-swap ${LIMITS.memoryMb}m`);
    expect(s).toContain('--cpus 0.5');
    expect(s).toContain('--pids-limit 64');
    expect(s).toContain('--user 1000:1000');
    expect(s).toContain('--cap-drop ALL');
    expect(s).toContain('--security-opt no-new-privileges');
    expect(s).toContain(`--ulimit cpu=${LIMITS.cpuSeconds}`);
    expect(s).toContain('--name runner-abc');
    expect(args).toContain('-i');
  });

  it('không gắn thư mục máy chủ, không chạy đặc quyền', () => {
    expect(args).not.toContain('-v');
    expect(args).not.toContain('--volume');
    expect(args.join(' ')).not.toContain('--privileged');
  });

  it('code là một tham số nguyên vẹn sau image (không qua shell)', () => {
    const code = 'import os; print("$HOME `id`")';
    const a = dockerRunArgs('python', code, 'n1');
    expect(a.slice(-4)).toEqual([SANDBOX_LANGUAGES.python.image, 'python3', '-c', code]);
    const j = dockerRunArgs('javascript', 'console.log(1)', 'n2');
    expect(j.slice(-4)).toEqual([SANDBOX_LANGUAGES.javascript.image, 'node', '-e', 'console.log(1)']);
  });
});
