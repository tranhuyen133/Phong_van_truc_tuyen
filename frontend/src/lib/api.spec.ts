import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, adminApi, authApi, practiceApi, progressApi, request } from './api';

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
    ['answer', () => practiceApi.answer('tok', 'abc', 'Xin chào'), 'POST', '/api/practice-sessions/abc/answers', { text: 'Xin chào' }],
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
