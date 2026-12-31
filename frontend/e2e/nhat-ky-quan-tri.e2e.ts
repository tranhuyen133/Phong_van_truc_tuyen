import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/nhat-ky-quan-tri (FR-46, màn 45): Playwright với API giả, chạy ở desktop 1366 và mobile 390. */

const ADMIN = { id: 'a1', email: 'minh@devmail.vn', name: 'Trần Minh', role: 'ADMIN', emailVerified: true, twoFactorEnabled: true };
const ACTOR = { id: 'a1', name: 'Trần Minh' };
const id = (n: number) => `${String(n).padStart(8, '0')}-1111-4222-8333-444455556666`;

const PAGE1 = [
  { id: 'e1', action: 'PRO_GRANT', targetType: 'USER', targetId: '3f2a1b9c-1111-4222-8333-444455556666', createdAt: '2026-12-16T02:42:00.000Z', actor: ACTOR },
  { id: 'e2', action: 'TRACK_UPDATE', targetType: 'TRACK', targetId: 'a71c09de-1111-4222-8333-444455556666', createdAt: '2026-12-15T10:15:00.000Z', actor: ACTOR },
  { id: 'e3', action: 'CRITERION_CREATE', targetType: 'CRITERION', targetId: 'c0ffee12-1111-4222-8333-444455556666', createdAt: '2026-12-14T03:30:00.000Z', actor: null },
  { id: 'e4', action: 'QUESTION_UPDATE', targetType: 'QUESTION', targetId: id(4), createdAt: '2026-12-12T07:05:00.000Z', actor: ACTOR },
];
const PAGE2 = [{ id: 'e5', action: 'PRO_GRANT', targetType: 'USER', targetId: id(5), createdAt: '2026-12-01T01:00:00.000Z', actor: ACTOR }];

const requests: URLSearchParams[] = [];

function backend() {
  return async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, '');
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });

    if (path === '/auth/me') return json(200, ADMIN);
    if (path === '/notifications/unread-count') return json(200, { count: 0 });
    if (path === '/admin/audit-logs/actors') return json(200, [ACTOR, { id: 'a2', name: 'Lê Hoàng Phúc' }]);
    if (path === '/admin/audit-logs/export') {
      requests.push(url.searchParams);
      return route.fulfill({ status: 200, contentType: 'text/csv; charset=utf-8', body: '\uFEFF"Thời gian"\r\n' });
    }
    if (path === '/admin/audit-logs') {
      requests.push(url.searchParams);
      const q = url.searchParams;
      if (q.get('cursor') === 'e4') return json(200, { items: PAGE2, nextCursor: null });
      const items = q.get('action') ? PAGE1.filter((e) => e.action === q.get('action')) : PAGE1;
      return json(200, { items, nextCursor: q.get('action') ? null : 'e4' });
    }
    return json(404, { statusCode: 404, message: `Không có ${req.method()} ${path}` });
  };
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  requests.length = 0;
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

test('Nhật ký thao tác: xem 30 ngày, xem thêm, lọc theo loại; không có email', async ({ page }) => {
  await page.goto('/quan-tri/nhat-ky');
  const table = page.getByRole('table', { name: 'Nhật ký thao tác' });
  await expect(table.getByText('Cấp Pro')).toBeVisible();
  await expect(table.getByText('16/12/2026 09:42')).toBeVisible();
  await expect(table.getByText('Tài khoản đã xóa')).toBeVisible();
  // Thanh đầu trang có email của chính quản trị viên; bảng nhật ký thì không có email nào.
  await expect(table).not.toContainText('@');
  await shot(page, '70-nhat-ky-quan-tri');

  // Điện thoại: 5 mục quản trị của thanh dưới (thêm "Cấu hình" từ FR-21) nằm cùng một hàng.
  const quick = page.getByRole('navigation', { name: 'Điều hướng nhanh' });
  if (await quick.isVisible()) {
    const links = quick.getByRole('link');
    await expect(links).toHaveCount(5);
    const ys = await links.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(new Set(ys).size, 'các mục thanh dưới cùng một hàng').toBe(1);
  }

  await page.getByRole('button', { name: 'Xem thêm' }).click();
  await expect(table.locator('tbody tr')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Xem thêm' })).toHaveCount(0);

  await page.getByLabel('Loại thao tác').selectOption('TRACK_UPDATE');
  await expect(table.locator('tbody tr')).toHaveCount(1);
  expect(requests.at(-1)?.get('action')).toBe('TRACK_UPDATE');

  // Lọc theo người, khoảng ngày nhanh rồi xuất CSV: file tải về theo đúng bộ lọc đang chọn.
  await page.getByLabel('Người thực hiện').selectOption({ label: 'Trần Minh' });
  await page.getByLabel('Khoảng ngày').selectOption({ label: '7 ngày qua' });
  await expect.poll(() => requests.at(-1)?.get('actorId')).toBe('a1');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Xuất CSV' }).click();
  expect((await download).suggestedFilename()).toMatch(/^nhat-ky-.*\.csv$/);
  expect(Object.fromEntries(requests.at(-1) ?? [])).toMatchObject({ action: 'TRACK_UPDATE', actorId: 'a1' });
  await page.getByLabel('Khoảng ngày').selectOption({ label: 'Tùy chọn' });
  await expect(page.getByLabel('Từ ngày')).toBeVisible();
  await shot(page, '71-nhat-ky-tuy-chon');
});
