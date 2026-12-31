import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/quan-tri-cau-hinh (FR-21, tham khảo màn 44): Playwright với API giả có trạng thái, desktop 1366 và mobile 390. */

const ADMIN = { id: 'a1', email: 'minh@devmail.vn', name: 'Trần Minh', role: 'ADMIN', emailVerified: true, twoFactorEnabled: true };

interface Crit {
  id: string;
  key: string;
  nameVi: string;
  nameEn: string;
  description: string;
  appliesTo: 'ALL' | 'VERBAL' | 'VOICE' | 'CODE';
  sortOrder: number;
  active: boolean;
}

function crit(id: string, key: string, nameVi: string, description: string, appliesTo: Crit['appliesTo'] = 'VERBAL'): Crit {
  return { id, key, nameVi, nameEn: nameVi, description, appliesTo, sortOrder: 0, active: true };
}

function seed() {
  return [
    {
      id: 't1',
      industry: 'it',
      slug: 'backend',
      nameVi: 'Lập trình viên Backend',
      nameEn: 'Backend Developer',
      levels: ['intern', 'fresher', 'junior'],
      active: true,
      sessionCount: 128,
      criteria: [
        crit('c1', 'problem_solving', 'Giải quyết vấn đề', 'Phân tích yêu cầu, chia nhỏ vấn đề, cân nhắc phương án và đánh đổi.'),
        crit('c2', 'fundamentals', 'Kiến thức nền', 'Hiểu đúng khái niệm cốt lõi của vị trí, giải thích được vì sao.'),
        crit('c3', 'communication', 'Giao tiếp', 'Trả lời có cấu trúc, rõ ràng, đúng trọng tâm câu hỏi.'),
        crit('c4', 'experience_depth', 'Độ sâu kinh nghiệm', 'Ví dụ cụ thể từ dự án thật, nói được vai trò và kết quả.'),
        crit('c5', 'code_correctness', 'Đúng đắn', 'Code chạy đúng, qua các test kể cả trường hợp biên.', 'CODE'),
      ],
    },
    {
      id: 't2',
      industry: 'tai-chinh',
      slug: 'ke-toan',
      nameVi: 'Kế toán tổng hợp',
      nameEn: 'General Accountant',
      levels: ['fresher', 'junior'],
      active: false,
      sessionCount: 0,
      criteria: [crit('c6', 'accounting_basics', 'Nguyên lý kế toán', 'Nắm chắc bút toán, đối chiếu sổ sách.')],
    },
  ];
}

let tracks = seed();

function backend() {
  return async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const method = req.method();
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const body = () => (req.postData() ? (JSON.parse(req.postData()!) as Record<string, unknown>) : {});

    if (path === '/auth/me') return json(200, ADMIN);
    if (path === '/notifications/unread-count') return json(200, { count: 0 });
    if (path === '/admin/tracks' && method === 'GET') return json(200, tracks);
    const m = /^\/admin\/tracks\/([^/]+)(?:\/criteria(?:\/([^/]+))?)?$/.exec(path);
    const t = m ? tracks.find((x) => x.id === m[1]) : undefined;
    if (m && t) {
      const counted = () => t.criteria.filter((c) => c.active && (c.appliesTo === 'ALL' || c.appliesTo === 'VERBAL')).length;
      if (!path.includes('/criteria') && method === 'PATCH') {
        const b = body();
        if (b.active === true && counted() < 3) return json(400, { statusCode: 400, message: 'Cần ít nhất 3 tiêu chí hỏi đáp đang bật để bật vị trí.' });
        Object.assign(t, b);
        return json(200, t);
      }
      if (m[2] === 'order' && method === 'PUT') {
        const ids = body().ids as string[];
        t.criteria = ids.map((id) => t.criteria.find((c) => c.id === id)!);
        return json(200, t);
      }
      if (path.endsWith('/criteria') && method === 'POST') {
        const c = { ...(body() as unknown as Crit), id: `n${t.criteria.length}`, sortOrder: t.criteria.length, active: true };
        t.criteria.push(c);
        return json(201, c);
      }
      if (m[2] && method === 'PATCH') {
        const c = t.criteria.find((x) => x.id === m[2])!;
        const b = body();
        if (b.active === false && t.active && counted() - 1 < 3) {
          return json(400, { statusCode: 400, message: 'Vị trí đang bật cần ít nhất 3 tiêu chí hỏi đáp; tắt vị trí trước.' });
        }
        Object.assign(c, b);
        return json(200, c);
      }
    }
    return json(404, { statusCode: 404, message: `Không có ${method} ${path}` });
  };
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  tracks = seed();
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

test('Cấu hình vị trí: danh sách, mục menu, mở trang sửa', async ({ page }) => {
  await page.goto('/quan-tri/cau-hinh');
  const table = page.getByRole('table', { name: 'Vị trí luyện tập' });
  await expect(table.getByText('Lập trình viên Backend')).toBeVisible();
  await expect(table.getByText('4 hỏi đáp · 1 vòng code')).toBeVisible();
  await expect(table.getByText('Đang tắt')).toBeVisible();
  await shot(page, '71-cau-hinh-vi-tri');

  const quick = page.getByRole('navigation', { name: 'Điều hướng nhanh' });
  if (await quick.isVisible()) {
    const links = quick.getByRole('link');
    await expect(links).toHaveCount(5);
    const ys = await links.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(ys).size, 'các mục thanh dưới cùng một hàng').toBe(1);
  }

  await page.getByRole('link', { name: 'Sửa Lập trình viên Backend' }).click();
  await expect(page).toHaveURL(/\/quan-tri\/cau-hinh\/t1$/);
  await expect(page.getByRole('heading', { name: 'Lập trình viên Backend' })).toBeVisible();
});

test('Sửa vị trí: đổi thứ tự, chặn tắt khi còn < 3, thêm tiêu chí, bật vị trí mới', async ({ page }) => {
  await page.goto('/quan-tri/cau-hinh/t1');
  await expect(page.getByRole('heading', { name: 'Lập trình viên Backend' })).toBeVisible();
  await shot(page, '72-sua-vi-tri');

  await page.getByRole('button', { name: 'Đưa Kiến thức nền lên' }).click();
  await expect(page.getByRole('listitem').first()).toContainText('Kiến thức nền');

  await page.getByRole('button', { name: 'Tắt Giao tiếp' }).click();
  await expect(page.getByRole('button', { name: 'Bật Giao tiếp' })).toBeVisible();
  await page.getByRole('button', { name: 'Tắt Độ sâu kinh nghiệm' }).click();
  await expect(page.getByText('Vị trí đang bật cần ít nhất 3 tiêu chí hỏi đáp; tắt vị trí trước.')).toBeVisible();

  await page.goto('/quan-tri/cau-hinh/t2');
  await expect(page.getByRole('button', { name: 'Bật vị trí' })).toBeDisabled();
  await expect(page.getByText('Cần ít nhất 3 tiêu chí hỏi đáp đang bật (hiện có 1).')).toBeVisible();
  for (const [key, name] of [
    ['excel', 'Thành thạo Excel'],
    ['communication', 'Giao tiếp'],
  ]) {
    await page.getByRole('button', { name: 'Thêm tiêu chí' }).click();
    const form = page.getByRole('form', { name: 'Thêm tiêu chí' });
    await form.getByLabel('Mã tiêu chí').fill(key);
    await form.getByLabel('Tên tiếng Việt').fill(name);
    await form.getByLabel('Tên tiếng Anh').fill(name);
    await form.getByLabel('Mô tả').fill(`Mô tả ${name}.`);
    await form.getByRole('button', { name: 'Lưu tiêu chí' }).click();
    await expect(page.getByRole('listitem').filter({ hasText: name })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Bật vị trí' }).click();
  await expect(page.getByText('Đã bật vị trí.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tắt vị trí' })).toBeEnabled();
});
