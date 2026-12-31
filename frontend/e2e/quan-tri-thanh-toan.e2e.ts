import { expect, test, type Page } from '@playwright/test';

/**
 * Trang quản trị đơn và doanh thu (spec quan-tri-don): thẻ Doanh thu ở /quan-tri, trang /quan-tri/thanh-toan (lọc, tìm, cấp Pro).
 * Backend giả bằng page.route, khớp GET /admin/billing/orders, POST /admin/billing/grants (backend có e2e riêng:
 * test/goi-tra-phi-quan-tri.e2e-spec.ts). Chụp 1366px và 390px (e2e/anh/<project>/6x-*.png); không cuộn ngang, console sạch.
 */

const ADMIN = { id: '9', email: 'admin@demo.vn', name: 'Quản trị Demo', role: 'ADMIN', emailVerified: true };
const STATUSES = ['PAID', 'PAID', 'PAID', 'PENDING', 'CANCELLED', 'EXPIRED', 'PAID', 'AMOUNT_MISMATCH', 'PAID', 'FAILED'];

function orders(month: string) {
  const list = month === '2026-12' ? STATUSES : ['PAID', 'CANCELLED'];
  return list.map((status, i) => {
    const day = String(15 - i).padStart(2, '0');
    return {
      orderCode: 765800100 + i,
      planCode: 'PRO_30',
      amountVnd: status === 'AMOUNT_MISMATCH' ? 50000 : 99000,
      status,
      createdAt: `${month}-${day}T03:00:00.000Z`,
      paidAt: status === 'PAID' ? `${month}-${day}T03:01:00.000Z` : null,
    };
  });
}

function report(month: string) {
  const list = orders(month);
  const paid = list.filter((o) => o.status === 'PAID');
  return { month, revenueVnd: paid.reduce((s, o) => s + o.amountVnd, 0), paidCount: paid.length, orders: list };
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
      return json(200, {
        month,
        budgetUsd: 20,
        spentUsd: 6.2,
        percent: 31,
        aiEnabled: true,
        byPurpose: [
          { purpose: 'TURN', spentUsd: 1.2, calls: 812 },
          { purpose: 'FEEDBACK', spentUsd: 5, calls: 74 },
        ],
        sessionsByDay: [{ day: `${month}-01`, count: 3 }],
      });
    }
    if (url.pathname === '/api/admin/billing/orders') return json(200, report(url.searchParams.get('month') ?? '2026-12'));
    if (url.pathname === '/api/admin/billing/grants' && route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as { email: string };
      if (body.email !== 'lan.tran@devmail.vn') return json(404, { statusCode: 404, message: 'Không tìm thấy tài khoản có email này.' });
      return json(201, { proUntil: '2027-01-15T08:00:00.000Z' });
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
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true, animations: 'disabled' });
}

test('Quản trị: thẻ Doanh thu → trang Thanh toán, lọc, tìm mã đơn, đổi tháng', async ({ page }) => {
  await page.goto('/quan-tri');
  const card = page.getByRole('region', { name: 'Doanh thu tháng 12/2026' });
  await expect(card.getByText('495.000 đ')).toBeVisible();
  await expect(card.getByText('5 đơn đã thanh toán')).toBeVisible();
  await shot(page, '60-quan-tri-doanh-thu');

  await card.getByRole('link', { name: 'Xem đơn' }).click();
  await expect(page).toHaveURL(/\/quan-tri\/thanh-toan\?thang=2026-12$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Thanh toán' })).toBeVisible();
  await expect(page.getByText(/Cần xử lý tay: 1 đơn lệch số tiền/)).toBeVisible();
  const table = page.getByRole('table', { name: 'Đơn trong tháng' });
  // Đếm hàng đơn trong thân bảng (ở 390px hàng tiêu đề ẩn, mỗi đơn thành một khối).
  const rows = table.locator('tbody tr');
  await expect(rows).toHaveCount(10);
  await shot(page, '61-thanh-toan');

  await page.getByRole('combobox', { name: 'Trạng thái' }).selectOption('AMOUNT_MISMATCH');
  await expect(rows).toHaveCount(1);
  await page.getByRole('combobox', { name: 'Trạng thái' }).selectOption('');
  await page.getByRole('textbox', { name: 'Tìm mã đơn' }).fill('765800103');
  await expect(rows).toHaveCount(1);
  await expect(table).toContainText('Chờ thanh toán');

  // Tìm theo vai trò: Next giữ trang /quan-tri vừa rời ở dạng ẩn, ô "Tháng" của nó vẫn trong DOM nhưng không hiện.
  await page.getByRole('combobox', { name: 'Tháng', exact: true }).selectOption('2026-11');
  await expect(page.getByRole('region', { name: 'Tóm tắt tháng 11/2026' }).getByText('99.000 đ')).toBeVisible();
  // Đổi tháng thì bộ lọc về mặc định.
  await expect(page.getByRole('textbox', { name: 'Tìm mã đơn' })).toHaveValue('');
});

test('Cấp Pro thủ công: kiểm trường, xác nhận, thành công; email không có thì báo lỗi', async ({ page }) => {
  await page.goto('/quan-tri/thanh-toan');
  const form = page.getByRole('region', { name: 'Cấp Pro thủ công' });
  await form.getByRole('button', { name: 'Cấp Pro' }).click();
  await expect(form.getByText('Nhập email.')).toBeVisible();

  await form.getByLabel('Email').fill('lan.tran@devmail.vn');
  await form.getByLabel('Lý do').fill('Hoàn tiền tay đơn 765800107');
  await form.getByRole('button', { name: 'Cấp Pro' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cấp 30 ngày Pro cho lan.tran@devmail.vn?' });
  await expect(dialog).toBeVisible();
  await shot(page, '62-cap-pro-xac-nhan');
  await dialog.getByRole('button', { name: 'Cấp Pro' }).click();
  await expect(form.getByText('Đã cấp. Pro đến 15/01/2027.')).toBeVisible();

  await form.getByLabel('Email').fill('khong.co@devmail.vn');
  await form.getByLabel('Lý do').fill('Tặng');
  await form.getByRole('button', { name: 'Cấp Pro' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cấp Pro' }).click();
  await expect(form.getByText('Không tìm thấy tài khoản có email này.')).toBeVisible();
});
