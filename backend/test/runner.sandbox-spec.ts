import { execFileSync } from 'node:child_process';
import { dockerExecutor } from '../src/runner/docker-executor.js';

/**
 * Chạy thật trên Docker (spec vong-code, tiêu chí nghiệm thu sandbox). Cần image đã dựng:
 * `bash scripts/dung-sandbox.sh`. Chạy: `pnpm --filter backend test:sandbox`.
 */
const py = (code: string, input = '') => dockerExecutor('python', code, input);
const js = (code: string, input = '') => dockerExecutor('javascript', code, input);

function containersLeft(): string {
  return execFileSync('docker', ['ps', '-aq', '--filter', 'name=^runner-'], { encoding: 'utf8' }).trim();
}

describe('sandbox thật (Docker)', () => {
  it('Python và JavaScript: đọc stdin, in kết quả', async () => {
    expect(await py('a, b = map(int, input().split())\nprint(a + b)', '1 2')).toMatchObject({ status: 'OK', stdout: '3\n' });
    const r = await js("const [a,b]=require('fs').readFileSync(0,'utf8').trim().split(' ').map(Number);console.log(a+b)", '-5 5');
    expect(r).toMatchObject({ status: 'OK', stdout: '0\n' });
  });

  it('lỗi chạy → RUNTIME_ERROR kèm stderr', async () => {
    const r = await py('raise ValueError("hong")');
    expect(r.status).toBe('RUNTIME_ERROR');
    expect(r.stderr).toContain('ValueError');
  });

  it('vòng lặp vô hạn → TIMEOUT trong ≤ 5 giây (+ khởi động), container bị xóa', async () => {
    const t0 = Date.now();
    const r = await py('while True: pass');
    expect(r.status).toBe('TIMEOUT');
    expect(Date.now() - t0).toBeLessThan(9000);
    expect(containersLeft()).toBe('');
  });

  it('không ra được mạng', async () => {
    const r = await py('import urllib.request\nurllib.request.urlopen("http://1.1.1.1", timeout=2)\nprint("RA DUOC")');
    expect(r.stdout).not.toContain('RA DUOC');
    expect(r.status).toBe('RUNTIME_ERROR');
  });

  it('không ghi được ngoài /tmp, không đọc được /etc/shadow; ghi /tmp được', async () => {
    expect((await py('open("/home/x.txt","w").write("x")')).status).toBe('RUNTIME_ERROR');
    expect((await py('print(open("/etc/shadow").read())')).status).toBe('RUNTIME_ERROR');
    expect(await py('open("/tmp/a","w").write("ok")\nprint(open("/tmp/a").read())')).toMatchObject({ status: 'OK', stdout: 'ok\n' });
  });

  it('chạy với user không phải root', async () => {
    expect((await py('import os\nprint(os.getuid())')).stdout).toBe('1000\n');
  });

  it('fork bomb bị chặn, lượt chạy sau vẫn bình thường', async () => {
    const r = await py('import os\nwhile True:\n    try:\n        os.fork()\n    except OSError:\n        pass');
    expect(['TIMEOUT', 'RUNTIME_ERROR', 'MEMORY_LIMIT']).toContain(r.status);
    expect(await py('print("van song")')).toMatchObject({ status: 'OK', stdout: 'van song\n' });
  });

  it('xin 1 GB RAM → không chạy được (MEMORY_LIMIT hoặc RUNTIME_ERROR)', async () => {
    const r = await py('x = bytearray(1024 * 1024 * 1024)\nprint("du")');
    expect(r.stdout).not.toContain('du');
    expect(['MEMORY_LIMIT', 'RUNTIME_ERROR']).toContain(r.status);
  });

  it('in 10 MB → output cắt ở 64 KB, có cờ truncated', async () => {
    const r = await py('import sys\nsys.stdout.write("a" * 10_000_000)');
    expect(r.truncated).toBe(true);
    expect(r.stdout.length).toBeLessThanOrEqual(64 * 1024);
  });
});
