import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/thong-bao (FR-43): Playwright với API giả, chạy ở desktop 1366 và mobile 390. */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

function backend() {
  const items = [
    { id: 'n1', type: 'FEEDBACK_READY', targetId: 's1', readAt: null as string | null, createdAt: ago(10_000) },
    { id: 'n2', type: 'PRO_EXPIRING', targetId: '2026-12-19T00:00:00.000Z', readAt: null as string | null, createdAt: ago(12 * 60_000) },
    { id: 'n3', type: 'PAYMENT_SUCCEEDED', targetId: 'o1', readAt: ago(3_600_000) as string | null, createdAt: ago(2 * 3_600_000) },
  ];
  const unread = () => items.filter((n) => !n.readAt);
  return async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname.replace(/^\/api/, '');
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });

    if (path === '/auth/me') return json(200, USER);
    if (path === '/notifications/unread-count') return json(200, { count: unread().length });
    if (path === '/notifications' && req.method() === 'GET') {
      const list = url.searchParams.get('filter') === 'unread' ? unread() : items;
      return json(200, { items: list, unreadCount: unread().length });
    }
    const m = path.match(/^\/notifications\/(\w+)\/read$/);
    if (m && req.method() === 'POST') {
      const n = items.find((i) => i.id === m[1]);
      if (n) n.readAt = new Date().toISOString();
      return route.fulfill({ status: 204 });
    }
    return json(404, { statusCode: 404, message: 'Not Found' });
  };
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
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

test('Bảng nổi từ chuông (màn 46): khổ rộng mở bảng, khổ hẹp mở trang', async ({ page }) => {
  await page.goto('/cv');
  const bell = page.getByRole('link', { name: 'Thông báo, 2 chưa đọc' });
  await bell.click();
  const panel = page.getByRole('dialog', { name: 'Thông báo' });
  if ((page.viewportSize()?.width ?? 0) < 640) {
    await expect(page).toHaveURL(/\/thong-bao$/);
    await expect(panel).toHaveCount(0);
    return;
  }
  await expect(panel.getByRole('listitem')).toHaveCount(3);
  await expect(page).toHaveURL(/\/cv$/);
  const box = await panel.boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= 1366).toBe(true);
  await shot(page, '64b-bang-thong-bao');
  // Khổ nhỏ nhất còn mở bảng: không được tràn mép.
  await page.setViewportSize({ width: 640, height: 800 });
  const small = await panel.boundingBox();
  expect(small && small.x >= 0 && small.x + small.width <= 640).toBe(true);
  await page.setViewportSize({ width: 1366, height: 800 });

  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await expect(bell).toBeFocused();
  await bell.click();
  await panel.getByRole('button', { name: /Gói Pro sắp hết hạn/ }).click();
  await expect(page).toHaveURL(/\/goi$/);
  await expect(panel).toHaveCount(0);
});

test('Chuông → trang thông báo → tab Chưa đọc → bấm dòng thì đánh dấu đọc và mở trang', async ({ page }) => {
  await page.goto('/cv');
  const bell = page.getByRole('link', { name: 'Thông báo, 2 chưa đọc' });
  await expect(bell).toBeVisible();
  await bell.click();
  if ((page.viewportSize()?.width ?? 0) >= 640) await page.getByRole('link', { name: 'Xem tất cả thông báo' }).click();

  await expect(page).toHaveURL(/\/thong-bao$/);
  await expect(page.getByRole('heading', { name: /Thông báo/, level: 1 })).toBeVisible();
  const list = page.getByRole('list', { name: 'Danh sách thông báo' });
  await expect(list.getByRole('listitem')).toHaveCount(3);
  await expect(list).toContainText('Gói Pro sắp hết hạn (còn dưới 3 ngày).');
  await expect(list).toContainText('12 phút trước');
  await shot(page, '64-thong-bao');

  await page.getByRole('radio', { name: 'Chưa đọc (2)' }).click();
  await expect(list.getByRole('listitem')).toHaveCount(2);

  await list.getByRole('button', { name: /Gói Pro sắp hết hạn/ }).click();
  await expect(page).toHaveURL(/\/goi$/);
  await expect(page.getByRole('link', { name: 'Thông báo, 1 chưa đọc' })).toBeVisible();
});
