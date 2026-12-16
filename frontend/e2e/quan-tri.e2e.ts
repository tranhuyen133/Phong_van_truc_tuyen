import { expect, test, type Page } from '@playwright/test';

/**
 * Trang quản trị /quan-tri (spec quan-tri-chi-phi): tải, đổi tháng, ảnh 1366px và 390px, không cuộn ngang, console sạch.
 * Backend giả bằng page.route, khớp hợp đồng GET /admin/usage (backend thật có e2e riêng: test/quan-tri.e2e-spec.ts).
 */

const ADMIN = { id: '9', email: 'admin@demo.vn', name: 'Quản trị Demo', role: 'ADMIN', emailVerified: true };

function report(month: string, percent: number) {
  const days = month === '2026-12' ? 15 : 30;
  return {
    month,
    budgetUsd: 20,
    spentUsd: (percent / 100) * 20,
    percent,
    aiEnabled: true,
    byPurpose: [
      { purpose: 'TURN', spentUsd: 0.41, calls: 812 },
      { purpose: 'FEEDBACK', spentUsd: (percent / 100) * 20 - 0.41, calls: 74 },
    ],
    sessionsByDay: Array.from({ length: days }, (_, i) => ({
      day: `${month}-${String(i + 1).padStart(2, '0')}`,
      count: (i * 7) % 5,
    })),
  };
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const json = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.pathname === '/api/auth/me') return json(200, ADMIN);
    if (url.pathname === '/api/admin/usage') {
      const month = url.searchParams.get('month') ?? '2026-12';
      return json(200, report(month, month === '2026-12' ? 84.3 : 41.2));
    }
    return json(404, { statusCode: 404, message: 'Not Found' });
  });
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

test('Quản trị: chi phí tháng (cảnh báo từ 80%), số buổi theo ngày, đổi tháng', async ({ page }) => {
  await page.goto('/quan-tri');
  await expect(page.getByText('16,86 / 20 USD')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('data-tone', 'warning');
  await expect(page.getByRole('list', { name: 'Số buổi theo ngày' }).getByRole('listitem')).toHaveCount(15);
  await expect(page.getByRole('navigation', { name: test.info().project.name === 'mobile' ? 'Điều hướng nhanh' : 'Điều hướng chính' })).not.toContainText('Luyện');
  await shot(page, '30-quan-tri');

  await page.getByLabel('Tháng', { exact: true }).selectOption('2026-11');
  await expect(page.getByText('8,24 / 20 USD')).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('data-tone', 'normal');
  await expect(page.getByRole('list', { name: 'Số buổi theo ngày' }).getByRole('listitem')).toHaveCount(30);
  await shot(page, '31-quan-tri-thang-truoc');
});
