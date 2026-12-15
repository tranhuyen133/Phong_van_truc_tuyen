import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createRunnerServer, type Executor } from './runner-server.js';
import { RunQueue } from './run-queue.js';

const SECRET = 'khoa-bi-mat-runner-test';
let server: Server;
let base: string;
let calls: Array<{ language: string; code: string; input: string }>;

const fake: Executor = async (language, code, input) => {
  calls.push({ language, code, input });
  return { status: 'OK', stdout: `ra:${input}`, stderr: '', timeMs: 5, truncated: false };
};

async function start(executor: Executor = fake, queue = new RunQueue(2, 1000)) {
  server = createRunnerServer({ secret: SECRET, executor, queue });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const post = (body: unknown, key: string | null = SECRET, path = '/run') =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { 'x-runner-key': key } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

beforeEach(() => {
  calls = [];
});
afterEach(async () => {
  await new Promise((r) => server.close(r));
});

describe('runner HTTP (spec vong-code)', () => {
  it('đúng khóa: chạy từng input theo thứ tự, trả kết quả từng test', async () => {
    await start();
    const res = await post({ language: 'python', code: 'print(input())', inputs: ['1', '2'] });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { results: Array<{ stdout: string }> };
    expect(body.results.map((r) => r.stdout)).toEqual(['ra:1', 'ra:2']);
    expect(calls.map((c) => c.input)).toEqual(['1', '2']);
  });

  it('thiếu hoặc sai khóa → 401, không chạy gì', async () => {
    await start();
    expect((await post({ language: 'python', code: 'x', inputs: [''] }, null)).status).toBe(401);
    expect((await post({ language: 'python', code: 'x', inputs: [''] }, 'sai')).status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it('đầu vào sai → 400: ngôn ngữ lạ, code rỗng/quá 20.000 ký tự, không có input, quá 20 input, JSON hỏng', async () => {
    await start();
    const bad = [
      { language: 'java', code: 'x', inputs: [''] },
      { language: 'python', code: '', inputs: [''] },
      { language: 'python', code: 'x'.repeat(20_001), inputs: [''] },
      { language: 'python', code: 'x', inputs: [] },
      { language: 'python', code: 'x', inputs: Array(21).fill('') },
      { language: 'python', code: 'x', inputs: [1] },
      '{hong',
    ];
    for (const b of bad) expect((await post(b)).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it('đường dẫn hoặc phương thức khác → 404', async () => {
    await start();
    expect((await post({}, SECRET, '/khac')).status).toBe(404);
    expect((await fetch(base + '/run')).status).toBe(404);
  });

  it('hàng đợi đầy quá hạn → 503', async () => {
    let release!: () => void;
    const slow: Executor = () =>
      new Promise((r) => (release = () => r({ status: 'OK', stdout: '', stderr: '', timeMs: 1, truncated: false })));
    await start(slow, new RunQueue(1, 30));
    const first = post({ language: 'python', code: 'x', inputs: [''] });
    await new Promise((r) => setTimeout(r, 10));
    expect((await post({ language: 'python', code: 'x', inputs: [''] })).status).toBe(503);
    release();
    expect((await first).status).toBe(200);
  });

  it('bộ chạy lỗi → 500 câu chung, không lộ chi tiết', async () => {
    await start(async () => {
      throw new Error('docker: permission denied /var/run/docker.sock');
    });
    const res = await post({ language: 'python', code: 'x', inputs: [''] });
    expect(res.status).toBe(500);
    expect(await res.text()).not.toContain('docker.sock');
  });
});
