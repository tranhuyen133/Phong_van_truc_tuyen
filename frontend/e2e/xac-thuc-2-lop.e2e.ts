import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/xac-thuc-2-lop (FR-37): Playwright với API giả, chạy ở desktop 1366 và mobile 390. */

const SEEKER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true, twoFactorEnabled: false };
const ADMIN = { id: '9', email: 'admin@demo.vn', name: 'Quản trị Demo', role: 'ADMIN', emailVerified: true, twoFactorEnabled: false };
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const CODES = ['7KQM-4XHD', 'P2WN-9RJT', 'C8VB-3LZE', 'H5YF-6MQA', 'T4GS-8NKW', 'R9DX-2PCU', 'E6JH-5VTB', 'W3LZ-7YMN', 'B8QK-4GFD', 'N2XR-9SHP'];

function backend(state: { user: typeof SEEKER | typeof ADMIN }) {
  return async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const body = req.postDataJSON() as Record<string, string> | null;
    const json = (status: number, data?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: data === undefined ? '' : JSON.stringify(data) });

    if (path === '/auth/me') return json(200, state.user);
    if (path === '/auth/login') return json(200, { twoFactorRequired: true, ticket: 'a.b.c', email: state.user.email });
    if (path === '/auth/login/2fa') {
      if (body?.code === '123456' || body?.backupCode) return json(200, { accessToken: 'tok', user: state.user });
      return json(401, { statusCode: 401, message: 'Mã xác thực không đúng' });
    }
    if (path === '/me/2fa/setup') return json(201, { secret: SECRET, otpauthUrl: `otpauth://totp/Luyen:lan?secret=${SECRET}&issuer=Luyen` });
    if (path === '/me/2fa/enable') {
      if (body?.code !== '123456') return json(400, { statusCode: 400, message: 'Mã xác thực không đúng' });
      state.user = { ...state.user, twoFactorEnabled: true };
      return json(200, { backupCodes: CODES });
    }
    if (path === '/me/2fa/disable') {
      state.user = { ...state.user, twoFactorEnabled: false };
      return route.fulfill({ status: 204 });
    }
    if (path === '/notifications/unread-count') return json(200, { count: 0 });
    if (path === '/billing/me') return json(200, { plan: 'FREE', proUntil: null, priceVnd: 99000, durationDays: 30, orders: [] });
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

const loggedIn = (page: Page) => page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));

test('Đăng nhập 2 bước: mật khẩu → mã sai → mã đúng → vào trang chủ', async ({ page }) => {
  await page.route('**/api/**', backend({ user: { ...SEEKER, twoFactorEnabled: true } }));
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(SEEKER.email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();

  await expect(page.getByRole('heading', { name: 'Nhập mã xác thực 2 lớp' })).toBeVisible();
  await expect(page.getByText(/Mã hiện tại đổi sau \d+ giây/)).toBeVisible();
  await shot(page, '65-dang-nhap-2fa');

  await page.getByLabel('Mã 6 số từ ứng dụng xác thực').fill('000000');
  await page.getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Mã xác thực không đúng' })).toBeVisible();

  await page.getByRole('button', { name: 'Dùng mã dự phòng' }).click();
  await expect(page.getByLabel('Mã dự phòng')).toBeVisible();
  await page.getByRole('button', { name: 'Dùng mã từ ứng dụng' }).click();

  await page.getByLabel('Mã 6 số từ ứng dụng xác thực').fill('123456');
  await page.getByRole('button', { name: 'Xác nhận' }).click();
  await expect(page).toHaveURL(/\/trang-chu$/);
});

test('Bật 2FA 3 bước: quét QR → nhập mã → 10 mã dự phòng → Xong về Tài khoản (Đang bật)', async ({ page }) => {
  await page.route('**/api/**', backend({ user: { ...SEEKER } }));
  await loggedIn(page);
  await page.goto('/tai-khoan');
  await page.getByRole('link', { name: 'Bật xác thực 2 lớp' }).click();

  await expect(page).toHaveURL(/\/tai-khoan\/2fa$/);
  await expect(page.getByRole('img', { name: 'Mã QR để quét bằng ứng dụng xác thực' })).toBeVisible();
  await expect(page.getByText('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP')).toBeVisible();
  await shot(page, '66-bat-2fa');

  await page.getByLabel('Mã xác thực 6 số').fill('123456');
  await page.getByRole('button', { name: 'Xác nhận mã' }).click();
  const list = page.getByRole('list', { name: 'Mã dự phòng' });
  await expect(list.getByRole('listitem')).toHaveCount(10);
  await expect(page.getByRole('status').filter({ hasText: 'Đã bật xác thực 2 lớp' })).toBeVisible();
  await shot(page, '67-ma-du-phong');

  await page.getByRole('link', { name: 'Xong' }).click();
  await expect(page).toHaveURL(/\/tai-khoan$/);
  await expect(page.getByText('Đang bật')).toBeVisible();

  // Tắt lại: mật khẩu + mã.
  await page.getByRole('button', { name: 'Tắt xác thực 2 lớp' }).click();
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByLabel('Mã 6 số hoặc mã dự phòng').fill('123456');
  await page.getByRole('button', { name: 'Xác nhận tắt' }).click();
  await expect(page.getByText('Đã tắt xác thực 2 lớp.')).toBeVisible();
  await expect(page.getByText('Đang tắt')).toBeVisible();
});

test('Quản trị viên chưa bật 2FA: mở /quan-tri bị chuyển tới trang bật 2FA', async ({ page }) => {
  await page.route('**/api/**', backend({ user: { ...ADMIN } }));
  await loggedIn(page);
  await page.goto('/quan-tri');
  await expect(page).toHaveURL(/\/tai-khoan\/2fa$/);
  await expect(page.getByText('Tài khoản quản trị phải bật xác thực 2 lớp trước khi vào trang quản trị.')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Mã QR để quét bằng ứng dụng xác thực' })).toBeVisible();
});
