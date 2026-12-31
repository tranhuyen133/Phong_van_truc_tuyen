import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/de-vong-code (FR-45, tham khảo màn 30, 31): Playwright với API giả có trạng thái, desktop 1366 và mobile 390. */

const ADMIN = { id: 'a1', email: 'minh@devmail.vn', name: 'Trần Minh', role: 'ADMIN', emailVerified: true, twoFactorEnabled: true };
const TRACKS = [
  { id: 't1', industry: 'it', slug: 'backend', nameVi: 'Lập trình viên Backend', nameEn: 'Backend', levels: ['intern'], active: true, sessionCount: 0, criteria: [] },
  { id: 't2', industry: 'it', slug: 'frontend', nameVi: 'Lập trình viên Frontend', nameEn: 'Frontend', levels: ['intern'], active: true, sessionCount: 0, criteria: [] },
];

interface Q {
  id: string;
  title: string;
  bodyMd: string;
  type: string;
  difficulty: string;
  tags: string[];
  solutionMd: string | null;
  trackSlugs: string[];
  levels: string[];
  languages: { language: string; starterCode: string; referenceCode: string }[];
  tests: { input: string; expectedOutput: string; isHidden: boolean }[];
  active: boolean;
  verifiedAt: string | null;
  updatedAt: string;
  inUse: boolean;
}

function seed(): Q[] {
  const base = {
    tags: ['cơ bản'],
    solutionMd: null,
    trackSlugs: ['backend', 'frontend'],
    updatedAt: '2026-12-09T03:00:00.000Z',
    inUse: false,
  };
  return [
    {
      ...base,
      id: 'q1',
      title: 'Tổng hai số',
      bodyMd: 'Đọc hai số nguyên a, b trên một dòng (cách nhau một dấu cách). In ra a + b.\n\nGiới hạn: |a|, |b| ≤ 10^12.',
      type: 'ALGORITHM',
      difficulty: 'EASY',
      levels: ['intern'],
      languages: [
        { language: 'javascript', starterCode: "const lines = require('fs').readFileSync(0, 'utf8').split('\\n');\n", referenceCode: '// SAI: quên BigInt\nconsole.log(1)' },
        { language: 'python', starterCode: 'a, b = map(int, input().split())\n# In kết quả\n', referenceCode: 'a, b = map(int, input().split())\nprint(a + b)\n' },
      ],
      tests: [
        { input: '1 2', expectedOutput: '3', isHidden: false },
        { input: '-5 5', expectedOutput: '0', isHidden: false },
        { input: '999999999999 1', expectedOutput: '1000000000000', isHidden: true },
      ],
      active: false,
      verifiedAt: null,
    },
    {
      ...base,
      id: 'q2',
      title: 'Đếm từ trong câu',
      bodyMd: 'Đếm số từ.',
      type: 'ALGORITHM',
      difficulty: 'MEDIUM',
      levels: ['fresher'],
      languages: [{ language: 'python', starterCode: '', referenceCode: 'print(len(input().split()))' }],
      tests: [{ input: 'a b', expectedOutput: '2', isHidden: false }],
      active: true,
      verifiedAt: '2026-12-08T03:00:00.000Z',
      inUse: true,
    },
  ];
}

let questions = seed();

function summary(q: Q) {
  return {
    id: q.id,
    title: q.title,
    type: q.type,
    difficulty: q.difficulty,
    tags: q.tags,
    trackSlugs: q.trackSlugs,
    levels: q.levels,
    languages: q.languages.map((l) => l.language),
    publicTests: q.tests.filter((t) => !t.isHidden).length,
    hiddenTests: q.tests.filter((t) => t.isHidden).length,
    sessionCount: q.inUse ? 3 : 0,
    active: q.active,
    verifiedAt: q.verifiedAt,
    updatedAt: q.updatedAt,
    inUse: q.inUse,
  };
}

function backend() {
  return async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, '');
    const method = req.method();
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const body = () => JSON.parse(req.postData() ?? '{}') as Record<string, unknown>;

    if (path === '/auth/me') return json(200, ADMIN);
    if (path === '/notifications/unread-count') return json(200, { count: 0 });
    if (path === '/admin/tracks') return json(200, TRACKS);
    if (path === '/admin/questions' && method === 'GET') {
      const t = url.searchParams.get('type');
      const d = url.searchParams.get('difficulty');
      return json(200, questions.filter((q) => (!t || q.type === t) && (!d || q.difficulty === d)).map(summary));
    }
    const m = /^\/admin\/questions\/([^/]+)(\/active|\/verify)?$/.exec(path);
    const q = m ? questions.find((x) => x.id === m[1]) : undefined;
    if (m && q) {
      if (!m[2] && method === 'GET') return json(200, q);
      if (!m[2] && method === 'PUT') {
        Object.assign(q, body(), { verifiedAt: null });
        return json(200, q);
      }
      if (m[2] === '/active') {
        const active = body().active as boolean;
        if (active && !q.verifiedAt) return json(400, { statusCode: 400, message: 'Đề chưa được kiểm.' });
        q.active = active;
        return json(200, q);
      }
      if (m[2] === '/verify') {
        const languages = q.languages.map((l) => {
          const results = q.tests.map((t) => {
            const ok = !l.referenceCode.includes('SAI');
            return { ...t, status: ok ? 'PASSED' : 'WRONG_ANSWER', stdout: ok ? `${t.expectedOutput}\n` : '1\n', stderr: '', timeMs: 4 };
          });
          return { language: l.language, passed: results.filter((r) => r.status === 'PASSED').length, total: results.length, results };
        });
        const ok = languages.every((l) => l.passed === l.total);
        q.verifiedAt = ok ? '2026-12-16T03:00:00.000Z' : null;
        return json(200, { ok, verifiedAt: q.verifiedAt, languages });
      }
    }
    return json(404, { statusCode: 404, message: `Không có ${method} ${path}` });
  };
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  questions = seed();
  errors.length = 0;
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', backend());
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
});

test.afterEach(async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0;
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth, 'không được cuộn ngang').toBeLessThanOrEqual(width);
  expect(errors, 'console không có lỗi').toEqual([]);
});

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true });
}

test('Danh sách đề: bảng, lọc độ khó, vào từ trang Cấu hình', async ({ page }) => {
  await page.goto('/quan-tri/cau-hinh');
  await page.getByRole('link', { name: 'Đề vòng code' }).first().click();
  await expect(page).toHaveURL(/\/quan-tri\/de$/);
  const table = page.getByRole('table', { name: 'Đề vòng code' });
  await expect(table.getByText('Tổng hai số')).toBeVisible();
  await expect(table.getByText('2 công khai · 1 ẩn')).toBeVisible();
  await expect(table.getByText('Chưa kiểm')).toBeVisible();
  await expect(table.getByText('Có buổi đang làm')).toBeVisible();
  await shot(page, '73-de-vong-code');
  await page.getByLabel('Độ khó').selectOption('MEDIUM');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table.getByText('Đếm từ trong câu')).toBeVisible();
});

test('Soạn đề: chạy thử sai → sửa đáp án, lưu, chạy lại → bật đề', async ({ page }) => {
  await page.goto('/quan-tri/de/q1');
  await expect(page.getByRole('button', { name: 'Bật đề' })).toBeDisabled();
  await page.getByRole('button', { name: 'Chạy thử đáp án' }).click();
  const result = page.getByRole('region', { name: 'Kết quả chạy thử' });
  await expect(result.getByText('JavaScript: 0/3 test qua')).toBeVisible();
  await expect(result.getByText('Python: 3/3 test qua')).toBeVisible();
  await shot(page, '74-soan-de');

  await page.getByLabel('Đáp án mẫu (JavaScript)').fill("const [a, b] = require('fs').readFileSync(0, 'utf8').trim().split(' ').map(BigInt);\nconsole.log((a + b).toString());");
  await expect(page.getByRole('button', { name: 'Chạy thử đáp án' })).toBeDisabled();
  await page.getByRole('button', { name: 'Lưu' }).click();
  await expect(page.getByText('Đã lưu đề. Bấm "Chạy thử đáp án" trước khi bật.')).toBeVisible();
  await page.getByRole('button', { name: 'Chạy thử đáp án' }).click();
  await expect(page.getByText('Đáp án mẫu qua hết test. Bạn có thể bật đề.')).toBeVisible();
  await page.getByRole('button', { name: 'Bật đề' }).click();
  await expect(page.getByRole('button', { name: 'Tắt đề' })).toBeVisible();

  await page.getByRole('radio', { name: 'Xem trước' }).click();
  await expect(page.getByTestId('xem-truoc')).toContainText('Giới hạn: |a|, |b| ≤ 10^12.');
});

test('Đề đang có buổi làm: chỉ đọc, vẫn tắt được', async ({ page }) => {
  await page.goto('/quan-tri/de/q2');
  await expect(page.getByText('Đề đang có buổi làm dở: chưa sửa nội dung được. Bạn vẫn tắt đề được.')).toBeVisible();
  await expect(page.getByLabel('Tiêu đề')).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Lưu' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Tắt đề' }).click();
  await expect(page.getByRole('button', { name: 'Bật đề' })).toBeEnabled();
});
