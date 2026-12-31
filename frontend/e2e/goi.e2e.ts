import { expect, test, type Page } from '@playwright/test';

/**
 * Gói trả phí (specs/goi-tra-phi): trang Gói, mua Pro qua trang thanh toán giả, trang kết quả, khối Gói ở Tài khoản.
 * Backend giả trong trình duyệt; chụp 1366px và 390px (e2e/anh/<project>/5x-*.png).
 */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const PLANS = {
  purchasable: true,
  plans: [
    { code: 'FREE', name: 'Miễn phí', priceVnd: 0, days: 0, dailyLimit: 3, cvAiDaily: 2, cvRewriteDaily: 10 },
    { code: 'PRO_30', name: 'Pro 30 ngày', priceVnd: 99000, days: 30, dailyLimit: 10, cvAiDaily: 10, cvRewriteDaily: 50 },
  ],
};
const PRO_UNTIL = '2027-01-14T08:00:00.000Z';
const CODE = 765800123;

async function fakeBackend(page: Page) {
  const state = { paidAt: 0 };
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const json = (body: unknown) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    const order = (status: string) => ({
      orderCode: CODE,
      planCode: 'PRO_30',
      amountVnd: 99000,
      status,
      paidAt: status === 'PAID' ? '2026-12-15T13:00:00.000Z' : null,
      proUntil: status === 'PAID' ? PRO_UNTIL : null,
    });
    switch (`${method} ${url.pathname}`) {
      case 'GET /api/auth/me':
        return json(USER);
      case 'GET /api/me/practice-quota':
        return json({ limit: 3, usedToday: 1, remaining: 2 });
      case 'GET /api/billing/plans':
        return json(PLANS);
      case 'GET /api/billing/me':
        return json(
          state.paidAt > 0
            ? {
                plan: 'PRO_30',
                proUntil: PRO_UNTIL,
                orders: [{ ...order('PAID'), createdAt: '2026-12-15T12:59:00.000Z' }],
              }
            : { plan: 'FREE', proUntil: null, orders: [] },
        );
      case 'POST /api/billing/orders':
        return json({ ...order('PENDING'), createdAt: '2026-12-15T12:59:00.000Z', checkoutUrl: `${url.origin}/goi/thanh-toan-gia?ma=${CODE}` });
      case `GET /api/billing/orders/${CODE}`:
        // Webhook "đến" 3 giây sau khi trả: trang kết quả phải chờ rồi mới báo kích hoạt. Tính theo thời gian, không theo số lần
        // hỏi, vì React dev chạy effect hai lần.
        return json(order(state.paidAt > 0 && Date.now() - state.paidAt >= 3000 ? 'PAID' : 'PENDING'));
      case `POST /api/billing/fake/pay/${CODE}`:
        state.paidAt = Date.now();
        return json(order('PENDING'));
      case `POST /api/billing/orders/${CODE}/cancel`:
        return json(order('CANCELLED'));
      default:
        return route.fulfill({ status: 404, contentType: 'application/json', body: '{"statusCode":404}' });
    }
  });
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
}

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true, animations: 'disabled' });
}

test('Mua Pro: trang Gói → thanh toán giả → kết quả chờ xác nhận rồi kích hoạt → Tài khoản có lịch sử', async ({ page }) => {
  await fakeBackend(page);
  await page.goto('/goi');
  await expect(page.getByRole('heading', { level: 1, name: 'Gói dịch vụ cho người tìm việc' })).toBeVisible();
  const pro = page.getByRole('region', { name: 'Pro 30 ngày' });
  await expect(pro.getByText('99.000 đ')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Miễn phí' }).getByText('Đang dùng')).toBeVisible();
  await shot(page, '50-goi');

  await pro.getByRole('link', { name: 'Nâng cấp Pro' }).click();
  await expect(page).toHaveURL(/\/goi\/thanh-toan$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Thanh toán gói Pro' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Tóm tắt đơn hàng' }).getByText('99.000 đ').first()).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await shot(page, '50b-thanh-toan');
  await page.getByRole('button', { name: 'Thanh toán' }).click();
  await expect(page).toHaveURL(new RegExp(`/goi/thanh-toan-gia\\?ma=${CODE}$`));
  await expect(page.getByText('Trang thanh toán giả')).toBeVisible();
  await shot(page, '51-thanh-toan-gia');

  await page.getByRole('button', { name: 'Thanh toán thành công' }).click();
  await expect(page).toHaveURL(new RegExp(`/goi/ket-qua\\?ma=${CODE}$`));
  await expect(page.getByText('Đang xác nhận thanh toán…')).toBeVisible();
  await shot(page, '52-ket-qua-cho');
  await expect(page.getByText('Đã kích hoạt Pro đến 14/01/2027')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Thanh toán thành công' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Chi tiết thanh toán' })).toContainText('Chuyển khoản QR (payOS)');
  const start = await page.getByRole('link', { name: 'Bắt đầu buổi luyện mới' }).boundingBox();
  expect(start?.height, 'nút không bị bẹp ở khổ hẹp').toBeGreaterThanOrEqual(40);
  await shot(page, '53-ket-qua-pro');

  await page.goto('/goi');
  await expect(pro.getByText('Pro đến 14/01/2027')).toBeVisible();
  await expect(pro.getByRole('link', { name: 'Gia hạn thêm 30 ngày' })).toBeVisible();
  await shot(page, '54-goi-dang-pro');

  await page.goto('/tai-khoan');
  const billing = page.getByRole('region', { name: 'Gói và thanh toán' });
  await expect(billing.getByRole('table', { name: 'Lịch sử thanh toán' })).toContainText(String(CODE));
  // Bảng không bị cắt ở khổ hẹp: không có cuộn ngang bên trong.
  const scroller = billing.locator('.overflow-x-auto');
  expect(await scroller.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await billing.scrollIntoViewIfNeeded();
  await shot(page, '55-tai-khoan-goi');
});

test('Hủy ở trang thanh toán: trang kết quả báo đã hủy', async ({ page }) => {
  await fakeBackend(page);
  await page.goto(`/goi/thanh-toan-gia?ma=${CODE}`);
  await page.getByRole('button', { name: 'Hủy thanh toán' }).click();
  await expect(page.getByText(/Bạn đã hủy thanh toán/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Về trang Gói' })).toBeVisible();
});

test('Khổ 390px: thanh dưới có đủ 5 mục, mục Gói không tràn chữ', async ({ page }) => {
  await fakeBackend(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/goi');
  const bar = page.getByRole('navigation', { name: 'Điều hướng nhanh' });
  await expect(bar.getByRole('link')).toHaveCount(5);
  for (const link of await bar.getByRole('link').all()) {
    expect(await link.evaluate((el) => el.scrollWidth - el.clientWidth), 'không tràn ngang').toBeLessThanOrEqual(1);
  }
});
