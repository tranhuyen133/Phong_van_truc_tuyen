import { ServiceUnavailableException } from '@nestjs/common';
import { createCodeRunner, FakeCodeRunner, HttpCodeRunner } from './code-runner.js';

afterEach(() => vi.unstubAllGlobals());

describe('createCodeRunner (spec vong-code)', () => {
  it('có RUNNER_SECRET → gọi runner thật; không có ở dev/test → bản giả; production thiếu → lỗi', () => {
    expect(createCodeRunner({ NODE_ENV: 'development', RUNNER_SECRET: 'x'.repeat(16) })).toBeInstanceOf(HttpCodeRunner);
    expect(createCodeRunner({ NODE_ENV: 'test' })).toBeInstanceOf(FakeCodeRunner);
    expect(() => createCodeRunner({ NODE_ENV: 'production' })).toThrow('RUNNER_SECRET');
  });
});

describe('HttpCodeRunner', () => {
  const runner = new HttpCodeRunner('http://127.0.0.1:4300', 'khoa-bi-mat-1234');

  it('gửi khóa ở header, trả kết quả từng test', async () => {
    const results = [{ status: 'OK', stdout: '3\n', stderr: '', timeMs: 5, truncated: false }];
    const fetchFn = vi.fn().mockResolvedValue(new Response(JSON.stringify({ results }), { status: 200 }));
    vi.stubGlobal('fetch', fetchFn);
    expect(await runner.run('python', 'print(3)', ['1 2'])).toEqual(results);
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:4300/run');
    expect(new Headers(init.headers).get('x-runner-key')).toBe('khoa-bi-mat-1234');
    expect(JSON.parse(init.body as string)).toEqual({ language: 'python', code: 'print(3)', inputs: ['1 2'] });
  });

  it('runner bận (503) → 503 "Máy chấm đang bận"; lỗi khác hoặc không kết nối được → 503 "Máy chấm tạm lỗi"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 503 })));
    await expect(runner.run('python', 'x', [''])).rejects.toThrow(new ServiceUnavailableException('Máy chấm đang bận, bạn thử lại sau vài giây.'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 500 })));
    await expect(runner.run('python', 'x', [''])).rejects.toThrow('Máy chấm tạm lỗi');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(runner.run('python', 'x', [''])).rejects.toThrow('Máy chấm tạm lỗi');
  });
});
