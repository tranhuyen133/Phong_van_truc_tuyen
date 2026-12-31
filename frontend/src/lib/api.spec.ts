import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, adminApi, authApi, codeApi, practiceApi, progressApi, request } from './api';

function mockFetch(status: number, body: unknown) {
  // Mỗi lần gọi một Response mới: body của Response chỉ đọc được một lần.
  const fn = vi.fn().mockImplementation(async () =>
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('request', () => {
  it('gửi JSON tới /api + đường dẫn và trả về dữ liệu đã parse', async () => {
    const fetchFn = mockFetch(200, { ok: true });
    const data = await request<{ ok: boolean }>('/auth/login', { method: 'POST', body: { a: 1 } });

    expect(data).toEqual({ ok: true });
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/login');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ a: 1 }));
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  it('gắn Authorization khi có token', async () => {
    const fetchFn = mockFetch(200, {});
    await request('/auth/me', { token: 'abc' });
    const [, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer abc');
  });

  it('lỗi có message dạng chuỗi -> ApiError giữ status và câu báo lỗi', async () => {
    mockFetch(401, { statusCode: 401, message: 'Email hoặc mật khẩu không đúng' });
    const err = await request('/auth/login', { method: 'POST', body: {} }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(401);
    expect((err as ApiError).message).toBe('Email hoặc mật khẩu không đúng');
  });

  it('lỗi validate có message dạng mảng -> giữ đủ từng câu', async () => {
    mockFetch(400, { statusCode: 400, message: ['Email không hợp lệ', 'Mật khẩu tối thiểu 8 ký tự'] });
    const err = (await request('/auth/register', { method: 'POST', body: {} }).catch((e: unknown) => e)) as ApiError;

    expect(err.messages).toEqual(['Email không hợp lệ', 'Mật khẩu tối thiểu 8 ký tự']);
    expect(err.message).toBe('Email không hợp lệ. Mật khẩu tối thiểu 8 ký tự');
  });

  it('không kết nối được máy chủ -> ApiError status 0, câu báo tiếng Việt', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const err = (await request('/auth/me').catch((e: unknown) => e)) as ApiError;

    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(0);
    expect(err.message).toBe('Không kết nối được máy chủ. Vui lòng thử lại.');
  });

  it('lỗi không có body JSON -> câu báo chung', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('oops', { status: 500 })));
    const err = (await request('/auth/me').catch((e: unknown) => e)) as ApiError;

    expect(err.status).toBe(500);
    expect(err.message).toBe('Đã có lỗi xảy ra. Vui lòng thử lại.');
  });
});

describe('authApi', () => {
  it('login gọi POST /auth/login với email và mật khẩu', async () => {
    const result = { accessToken: 't', user: { id: '1', email: 'a@b.vn', name: 'A', role: 'JOB_SEEKER' } };
    const fetchFn = mockFetch(200, result);

    await expect(authApi.login({ email: 'a@b.vn', password: '12345678' })).resolves.toEqual(result);
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/login');
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.vn', password: '12345678' });
  });

  it('register gửi tên, email, mật khẩu và xác nhận đủ 16 tuổi (FR-01a)', async () => {
    const fetchFn = mockFetch(201, { accessToken: 't', user: {} });
    await authApi.register({ name: 'An', email: 'a@b.vn', password: '12345678', ageConfirmed: true });
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/register');
    expect(JSON.parse(init.body as string)).toEqual({ name: 'An', email: 'a@b.vn', password: '12345678', ageConfirmed: true });
  });

  it('me gửi token', async () => {
    const fetchFn = mockFetch(200, { id: '1' });
    await authApi.me('tok');
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/me');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });
});

describe('authApi: xác minh email, mật khẩu, xóa tài khoản (spec tai-khoan)', () => {
  it.each([
    ['verifyEmail', () => authApi.verifyEmail('t1'), 'POST', '/api/auth/verify-email', { token: 't1' }, null],
    ['resendVerification', () => authApi.resendVerification('a@b.vn'), 'POST', '/api/auth/resend-verification', { email: 'a@b.vn' }, null],
    ['forgotPassword', () => authApi.forgotPassword('a@b.vn'), 'POST', '/api/auth/forgot-password', { email: 'a@b.vn' }, null],
    ['resetPassword', () => authApi.resetPassword({ token: 't', password: '12345678' }), 'POST', '/api/auth/reset-password', { token: 't', password: '12345678' }, null],
    ['deleteAccount', () => authApi.deleteAccount('tok', { password: 'mk' }), 'DELETE', '/api/me', { password: 'mk' }, 'Bearer tok'],
  ] as const)('%s gọi đúng phương thức, đường dẫn, body', async (_n, call, method, url, body, auth) => {
    const fetchFn = mockFetch(204, undefined);
    await call();
    const [u, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(u).toBe(url);
    expect(init.method).toBe(method);
    expect(JSON.parse(init.body as string)).toEqual(body);
    expect(new Headers(init.headers).get('Authorization')).toBe(auth);
  });

  it('lỗi có mã riêng (code) → ApiError giữ mã để giao diện phân biệt', async () => {
    mockFetch(403, { statusCode: 403, code: 'EMAIL_NOT_VERIFIED', message: 'Bạn cần xác minh email' });
    const err = (await request('/practice-sessions', { method: 'POST', body: {} }).catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(403);
    expect(err.code).toBe('EMAIL_NOT_VERIFIED');
    mockFetch(403, { statusCode: 403, message: 'Bạn cần đồng ý' });
    const plain = (await request('/x').catch((e: unknown) => e)) as ApiError;
    expect(plain.code).toBeUndefined();
  });
});

describe('adminApi (spec quan-tri-chi-phi)', () => {
  it('usage gọi GET /admin/usage, có hoặc không có tháng', async () => {
    const fetchFn = mockFetch(200, { month: '2026-12' });
    await adminApi.usage('tok');
    await adminApi.usage('tok', '2026-11');
    const [u1, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    const [u2] = fetchFn.mock.calls[1] as [string, RequestInit];
    expect(u1).toBe('/api/admin/usage');
    expect(u2).toBe('/api/admin/usage?month=2026-11');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });
});

describe('authApi: hồ sơ và đổi mật khẩu (spec ho-so-mat-khau)', () => {
  it('changePassword gọi POST /me/password, trả token mới', async () => {
    const fetchFn = mockFetch(200, { accessToken: 'moi' });
    await expect(authApi.changePassword('tok', { currentPassword: 'cu123456', newPassword: 'moi12345' })).resolves.toEqual({
      accessToken: 'moi',
    });
    const [u, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(u).toBe('/api/me/password');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ currentPassword: 'cu123456', newPassword: 'moi12345' });
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('updateProfile gọi PATCH /me, trả người dùng đã cập nhật', async () => {
    const updated = { id: '1', email: 'a@b.vn', name: 'Lan', role: 'JOB_SEEKER', emailVerified: true };
    const fetchFn = mockFetch(200, updated);
    await expect(authApi.updateProfile('tok', { name: 'Lan' })).resolves.toEqual(updated);
    const [u, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(u).toBe('/api/me');
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({ name: 'Lan' });
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('không còn hàm "đang hoàn thiện" (notReady) nào', async () => {
    const mod: Record<string, unknown> = await import('./api');
    expect(mod.NOT_READY_MESSAGE).toBeUndefined();
  });
});

describe('practiceApi (backend/src/practice)', () => {
  it.each([
    ['tracks', () => practiceApi.tracks('tok'), 'GET', '/api/tracks', undefined],
    ['consent', () => practiceApi.consent('tok'), 'POST', '/api/me/consent', undefined],
    ['quota', () => practiceApi.quota('tok'), 'GET', '/api/me/practice-quota', undefined],
    [
      'create',
      () => practiceApi.create('tok', { trackId: 't', level: 'fresher', language: 'vi', mainQuestionCount: 5 }),
      'POST',
      '/api/practice-sessions',
      { trackId: 't', level: 'fresher', language: 'vi', mainQuestionCount: 5 },
    ],
    ['list', () => practiceApi.list('tok'), 'GET', '/api/practice-sessions', undefined],
    ['get', () => practiceApi.get('tok', 'abc'), 'GET', '/api/practice-sessions/abc', undefined],
    ['end', () => practiceApi.end('tok', 'abc'), 'POST', '/api/practice-sessions/abc/end', undefined],
    ['feedback', () => practiceApi.feedback('tok', 'abc'), 'GET', '/api/practice-sessions/abc/feedback', undefined],
    ['remove', () => practiceApi.remove('tok', 'abc'), 'DELETE', '/api/practice-sessions/abc', undefined],
    ['xóa toàn bộ', () => authApi.deletePracticeData('tok'), 'DELETE', '/api/me/practice-data', undefined],
  ] as const)('%s gọi đúng phương thức, đường dẫn, token', async (_name, call, method, url, body) => {
    const fetchFn = mockFetch(200, {});
    await call();
    const [u, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(u).toBe(url);
    expect(init.method).toBe(method);
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
    expect(init.body).toBe(body === undefined ? undefined : JSON.stringify(body));
  });

  it('id lạ được mã hóa, không chèn được đường dẫn khác', async () => {
    const fetchFn = mockFetch(200, {});
    await practiceApi.get('tok', '../me');
    expect(fetchFn.mock.calls[0][0]).toBe('/api/practice-sessions/..%2Fme');
  });
});

describe('progressApi (backend/src/progress)', () => {
  it.each([
    ['get mặc định', () => progressApi.get('tok'), '/api/progress'],
    ['get theo vị trí + số buổi', () => progressApi.get('tok', { trackId: 't 1', limit: 30 }), '/api/progress?trackId=t+1&limit=30'],
    ['activity', () => progressApi.activity('tok'), '/api/progress/activity'],
  ])('%s', async (_name, call, url) => {
    const fetchFn = mockFetch(200, {});
    await call();
    const [calledUrl, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toBe(url);
    expect(init.method ?? 'GET').toBe('GET');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });
});

/** Response SSE giả: chia sẵn thành các mẩu để thử cả trường hợp sự kiện bị cắt giữa hai mẩu. */
function sseResponse(chunks: string[], status = 200) {
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
  return new Response(stream, { status, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
}

describe('vòng code (spec vong-code T4)', () => {
  it('codeApi.problem / run / submit gọi đúng route, gửi { code }', async () => {
    const fetchFn = mockFetch(200, { kind: 'RUN', passed: 1, total: 2, results: [] });
    await codeApi.problem('tok', 's1');
    await codeApi.run('tok', 's1', 'print(1)');
    await codeApi.submit('tok', 's1', 'print(2)');
    const calls = fetchFn.mock.calls as [string, RequestInit][];
    expect(calls.map(([u, i]) => `${i.method} ${u}`)).toEqual([
      'GET /api/practice-sessions/s1/problem',
      'POST /api/practice-sessions/s1/runs',
      'POST /api/practice-sessions/s1/submit',
    ]);
    expect(calls[1][1].body).toBe(JSON.stringify({ code: 'print(1)' }));
    expect(calls[2][1].body).toBe(JSON.stringify({ code: 'print(2)' }));
  });

  it('practiceApi.opening đọc stream: gọi onDelta theo từng mẩu, trả lượt đã lưu ở sự kiện done', async () => {
    const done = { turnId: 't1', kind: 'QUESTION', questionIndex: 1, sessionStatus: 'IN_PROGRESS', text: 'Vì sao dùng dict?' };
    const fetchFn = vi.fn().mockResolvedValue(
      sseResponse([
        'event: delta\ndata: {"text":"Vì sao "}\n\n',
        'event: delta\ndata: {"text":"dùng',
        ' dict?"}\n\nevent: done\n',
        `data: ${JSON.stringify(done)}\n\n`,
      ]),
    );
    vi.stubGlobal('fetch', fetchFn);
    const deltas: string[] = [];
    const turn = await practiceApi.opening('tok', 's1', (t) => deltas.push(t));

    expect(deltas).toEqual(['Vì sao ', 'dùng dict?']);
    expect(turn).toEqual(done);
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/practice-sessions/s1/opening');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('Accept')).toBe('text/event-stream');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('practiceApi.answerStream gửi { text } với Accept: text/event-stream', async () => {
    const done = { turnId: 't2', kind: 'QUESTION', questionIndex: 2, sessionStatus: 'IN_PROGRESS', text: 'Câu 2' };
    const fetchFn = vi.fn().mockResolvedValue(sseResponse([`event: done\ndata: ${JSON.stringify(done)}\n\n`]));
    vi.stubGlobal('fetch', fetchFn);
    await practiceApi.answerStream('tok', 's1', 'Vì tra cứu O(1)', () => {});
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/practice-sessions/s1/answers');
    expect(init.body).toBe(JSON.stringify({ text: 'Vì tra cứu O(1)' }));
    expect(new Headers(init.headers).get('Accept')).toBe('text/event-stream');
  });

  it('sự kiện error trong stream → ApiError mang mã và câu báo của backend', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse(['event: delta\ndata: {"text":"Vì"}\n\n', 'event: error\ndata: {"code":"AI_UNAVAILABLE","message":"AI đang bận"}\n\n']),
      ),
    );
    const err = await practiceApi.opening('tok', 's1', () => {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('AI_UNAVAILABLE');
    expect((err as ApiError).messages).toEqual(['AI đang bận']);
  });

  it('lỗi trước stream (409 JSON) → ApiError như request thường', async () => {
    mockFetch(409, { message: 'Hãy nộp bài trước khi trao đổi với người phỏng vấn.' });
    const err = await practiceApi.opening('tok', 's1', () => {}).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(409);
  });

  it('stream đóng mà không có done → ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse(['event: delta\ndata: {"text":"Vì"}\n\n'])));
    await expect(practiceApi.opening('tok', 's1', () => {})).rejects.toBeInstanceOf(ApiError);
  });

  it('FR-07 T6: hủy bằng AbortSignal giữa stream → ApiError mã ABORTED (không phải lỗi mạng), fetch nhận signal', async () => {
    const enc = new TextEncoder();
    let push: (s: string) => void = () => {};
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        push = (s) => c.enqueue(enc.encode(s));
      },
    });
    const ac = new AbortController();
    const fetchFn = vi.fn((_u: string, init: RequestInit) => {
      init.signal?.addEventListener('abort', () => void stream.cancel().catch(() => undefined));
      return Promise.resolve(new Response(stream, { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchFn);
    const deltas: string[] = [];
    const p = practiceApi.answerStream('tok', 's1', 'Trả lời', (t) => deltas.push(t), ac.signal);
    push('event: delta\ndata: {"text":"Vì"}\n\n');
    await vi.waitFor(() => expect(deltas).toEqual(['Vì']));
    ac.abort();
    const err = await p.catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('ABORTED');
    expect((fetchFn.mock.calls[0] as [string, RequestInit])[1].signal).toBe(ac.signal);
  });

  it('FR-07 T6: signal đã hủy trước khi gọi → ABORTED, không gọi fetch', async () => {
    const fetchFn = vi.fn();
    vi.stubGlobal('fetch', fetchFn);
    const ac = new AbortController();
    ac.abort();
    const err = await practiceApi.opening('tok', 's1', () => {}, ac.signal).catch((e: unknown) => e);
    expect((err as ApiError).code).toBe('ABORTED');
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('resumeApi (FR-38)', () => {
  it('upload gửi FormData (trường file), không tự đặt Content-Type JSON', async () => {
    const { resumeApi } = await import('./api');
    const fetchFn = mockFetch(201, { id: 'r1' });
    const file = new File(['%PDF-1.4'], 'cv.pdf', { type: 'application/pdf' });
    await resumeApi.upload('tok', file);
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/resumes');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get('file')).toBeInstanceOf(File);
    expect(new Headers(init.headers).get('Content-Type')).toBeNull();
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer tok');
  });

  it('save gửi PATCH JSON { title, extracted }', async () => {
    const { resumeApi } = await import('./api');
    const fetchFn = mockFetch(200, {});
    const extracted = { summary: 's', experience: [], projects: [], skills: ['Go'], education: [] };
    await resumeApi.save('tok', 'r1', { title: 'CV', extracted });
    const [url, init] = fetchFn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/resumes/r1');
    expect(init.method).toBe('PATCH');
    expect(init.body).toBe(JSON.stringify({ title: 'CV', extracted }));
  });
});
