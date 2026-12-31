import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/khong-gian-phong-van-vien, giai đoạn 1 (màn 7, 8 và trang cấp vai trò): API giả có trạng thái, 1366 và 390. */

const user = (role: string) => ({ id: 'u1', email: 'minh@devmail.vn', name: 'Trần Minh', role, emailVerified: true, twoFactorEnabled: true });
const TRACKS = [{ id: 't1', slug: 'backend', nameVi: 'Lập trình viên Backend' }];

function seed() {
  const base = {
    bodyMd: 'Đọc hai số nguyên a, b. In ra a + b.',
    solutionMd: null,
    trackSlugs: ['backend'],
    levels: ['intern'],
    languages: [{ language: 'python', starterCode: '# In kết quả\n', referenceCode: 'print(sum(map(int, input().split())))\n' }],
    tests: [
      { input: '1 2', expectedOutput: '3', isHidden: false },
      { input: '-5 5', expectedOutput: '0', isHidden: true },
    ],
    inUse: false,
    verifiedAt: '2026-12-09T03:00:00.000Z' as string | null,
  };
  return [
    { ...base, id: 'q1', title: 'Tổng hai số', type: 'ALGORITHM', difficulty: 'EASY', tags: ['Mảng & Băm'], active: true, sessionCount: 34, correctRate: 78 as number | null, updatedAt: '2026-12-09T03:00:00.000Z' },
    { ...base, id: 'q2', title: 'Sửa lỗi race condition trên Redis', type: 'DEBUG', difficulty: 'MEDIUM', tags: ['Redis', 'Đồng thời'], active: false, verifiedAt: null, sessionCount: 0, correctRate: null, updatedAt: '2026-12-03T03:00:00.000Z' },
    { ...base, id: 'q3', title: 'Top 3 sản phẩm bán chạy theo tháng', type: 'SQL', difficulty: 'HARD', tags: ['PostgreSQL'], active: true, sessionCount: 28, correctRate: 41, updatedAt: '2026-12-01T03:00:00.000Z' },
  ];
}

let questions = seed();
let people: { id: string; name: string; emailMasked: string }[] = [];
const errors: string[] = [];
const calls: string[] = [];

function backend(role: string) {
  return async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const method = req.method();
    calls.push(`${method} ${path}`);
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });

    if (path === '/auth/me') return json(200, user(role));
    if (path === '/tracks') return json(200, TRACKS);
    if (path === '/interviewer/questions' && method === 'GET') {
      return json(200, questions.map((q) => ({ ...q, languages: ['python'], publicTests: 1, hiddenTests: 1 })));
    }
    const q = questions.find((x) => path.startsWith(`/interviewer/questions/${x.id}`));
    if (q) {
      if (method === 'PUT') {
        Object.assign(q, JSON.parse(req.postData() ?? '{}'), { verifiedAt: null });
        return json(200, q);
      }
      if (path.endsWith('/verify')) {
        const results = q.tests.map((t) => ({ ...t, status: 'PASSED', stdout: t.expectedOutput, stderr: '', timeMs: 3 }));
        return json(200, { ok: true, verifiedAt: '2026-12-29T03:00:00.000Z', languages: [{ language: 'python', passed: 2, total: 2, results }] });
      }
      return json(200, q);
    }
    if (path === '/admin/interviewers' && method === 'GET') return json(200, people);
    if (path === '/admin/interviewers' && method === 'POST') {
      const p = { id: 'p1', name: 'Trần Lan', emailMasked: 'la***@devmail.vn' };
      people = [p];
      return json(201, p);
    }
    if (path === '/admin/interviewers/p1' && method === 'DELETE') return json(204);
    return json(404, { statusCode: 404, message: `Không có ${method} ${path}` });
  };
}

async function open(page: Page, role: string, url: string) {
  questions = seed();
  people = [];
  errors.length = 0;
  calls.length = 0;
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', backend(role));
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
  await page.goto(url);
}

test.afterEach(async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0;
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'không được cuộn ngang').toBeLessThanOrEqual(width);
  expect(errors, 'console không có lỗi').toEqual([]);
});

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true });
}

test('Ngân hàng câu hỏi: bảng, tìm không dấu, mở đề đang bật chỉ để xem', async ({ page }) => {
  await open(page, 'INTERVIEWER', '/phong-van/cau-hoi');
  const table = page.getByRole('table', { name: 'Ngân hàng câu hỏi' });
  await expect(table.getByText('78%')).toBeVisible();
  await expect(table.getByText('Mảng & Băm')).toBeVisible();
  await shot(page, '80-ngan-hang-cau-hoi');
  await page.getByLabel('Tìm theo tiêu đề hoặc thẻ').fill('tong hai');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('link', { name: 'Xem Tổng hai số' }).click();
  await expect(page.getByText('Đề đang bật cho người tìm việc luyện, chỉ quản trị viên sửa được.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Tiêu đề', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Lưu' })).toHaveCount(0);
});

test('Soạn câu hỏi đang tắt: sửa, lưu, chạy thử; không gọi API quản trị hay thông báo', async ({ page }) => {
  await open(page, 'INTERVIEWER', '/phong-van/cau-hoi/q2');
  await page.getByLabel('Tiêu đề').fill('Sửa lỗi tranh chấp trên Redis');
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText(/Đã lưu/)).toBeVisible();
  await page.getByRole('button', { name: 'Chạy thử đáp án' }).click();
  await expect(page.getByText('Đáp án mẫu qua hết test. Quản trị viên có thể bật đề này.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bật đề' })).toHaveCount(0);
  await shot(page, '81-soan-cau-hoi');
  expect(calls.filter((c) => c.includes('/admin/') || c.includes('/notifications'))).toEqual([]);
});

test('Phỏng vấn viên mở trang luyện tập hoặc quản trị thì về ngân hàng câu hỏi', async ({ page }) => {
  await open(page, 'INTERVIEWER', '/quan-tri/de');
  await expect(page).toHaveURL(/\/phong-van\/cau-hoi$/);
  await page.goto('/trang-chu');
  await expect(page).toHaveURL(/\/phong-van\/cau-hoi$/);
});

test('ADMIN cấp rồi thu hồi vai trò phỏng vấn viên', async ({ page }) => {
  await open(page, 'ADMIN', '/quan-tri/phong-van-vien');
  await page.getByLabel('Email tài khoản').fill('lan.moi@devmail.vn');
  await page.getByRole('button', { name: 'Cấp vai trò' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Xác nhận cấp' }).click();
  await expect(page.getByText('la***@devmail.vn')).toBeVisible();
  await shot(page, '82-cap-phong-van-vien');
  await page.getByRole('button', { name: 'Thu hồi Trần Lan' }).click();
  await page.getByRole('button', { name: 'Xác nhận thu hồi' }).click();
  await expect(page.getByText('Chưa có phỏng vấn viên')).toBeVisible();
});
