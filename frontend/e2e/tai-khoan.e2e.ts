import { expect, test, type Page } from '@playwright/test';

/**
 * Chụp 6 màn tài khoản ở 1366px (desktop) và 390px (mobile), mỗi trạng thái chính một ảnh,
 * kèm các kiểm tra bố cục trong spec. Ảnh lưu ở e2e/anh/<project>/ để đặt cạnh ảnh Stitch.
 * Backend giả bằng page.route, khớp hợp đồng API của specs/tai-khoan (backend thật có e2e riêng).
 */

const USER = { id: '1', email: 'minh.nguyen@gmail.com', name: 'Nguyễn Văn Minh', role: 'JOB_SEEKER', emailVerified: true };
const NEW_USER = { id: '2', email: 'lan.moi@devmail.vn', name: 'Trần Lan', role: 'JOB_SEEKER' };

async function mockApi(page: Page) {
  const state = { verified: false, registered: null as null | Record<string, unknown> };
  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const body = () => req.postDataJSON() as Record<string, string | boolean>;
    switch (url.pathname) {
      case '/api/auth/login':
        return body().password === 'sai'
          ? json(401, { statusCode: 401, message: 'Email hoặc mật khẩu không đúng' })
          : json(200, { accessToken: 'tok', user: USER });
      case '/api/auth/register': {
        const b = body();
        if (b.email === USER.email) return json(409, { statusCode: 409, message: 'Email đã được sử dụng' });
        if (b.ageConfirmed !== true) return json(400, { statusCode: 400, message: ['Bạn cần xác nhận đã đủ 16 tuổi'] });
        state.registered = b;
        return json(201, { accessToken: 'tok-moi', user: { ...NEW_USER, emailVerified: false } });
      }
      case '/api/auth/me': {
        const auth = req.headers().authorization;
        return auth === 'Bearer tok-moi' ? json(200, { ...NEW_USER, emailVerified: state.verified }) : json(200, USER);
      }
      case '/api/auth/verify-email':
        if (body().token !== 'dung') {
          return json(400, { statusCode: 400, message: 'Link xác minh không hợp lệ hoặc đã hết hạn. Hãy gửi lại email xác minh.' });
        }
        state.verified = true;
        return json(200, { email: NEW_USER.email });
      case '/api/auth/resend-verification':
      case '/api/auth/forgot-password':
        return json(204);
      case '/api/auth/reset-password':
        return body().token === 'dung'
          ? json(204)
          : json(400, { statusCode: 400, message: 'Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Hãy yêu cầu link mới.' });
      case '/api/me':
        if (req.method() === 'PATCH') return json(200, { ...USER, name: String(body().name) });
        if (req.method() !== 'DELETE') break;
        return body().password === 'sai' ? json(401, { statusCode: 401, message: 'Mật khẩu không đúng' }) : json(204);
      case '/api/me/password':
        return body().currentPassword === 'SaiMatKhau1'
          ? json(401, { statusCode: 401, message: 'Mật khẩu hiện tại không đúng' })
          : json(200, { accessToken: 'tok-doi' });
    }
    return json(404, { statusCode: 404, message: 'Not Found' });
  });
}

async function loggedIn(page: Page) {
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('console', (m) => {
    // Trình duyệt tự ghi "Failed to load resource" cho mọi phản hồi 4xx; đó là API giả trả lỗi có chủ đích.
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await mockApi(page);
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

/** Khối báo lỗi của trang (bỏ qua vùng thông báo chuyển trang rỗng của Next, cũng có role="alert"). */
const alert = (page: Page) => page.getByRole('alert').filter({ hasText: /\S/ });

const isMobile = () => test.info().project.name === 'mobile';

test('Đăng nhập: trống, sai mật khẩu', async ({ page }) => {
  await page.goto('/dang-nhap');
  await expect(page.getByRole('heading', { name: 'Chào mừng trở lại' })).toBeVisible();
  await shot(page, '01-dang-nhap');

  if (isMobile()) {
    await expect(page.getByRole('region', { name: 'Giới thiệu Luyện phỏng vấn với AI' })).toBeHidden();
    const box = await page.getByRole('button', { name: 'Đăng nhập' }).boundingBox();
    expect(box && box.y + box.height).toBeLessThanOrEqual(884);
  }

  await page.getByLabel('Email').fill('lan.nguyen@devmail.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('sai');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(alert(page)).toContainText('Email hoặc mật khẩu không đúng');
  await shot(page, '02-dang-nhap-sai-mat-khau');
});

test('Đăng nhập đúng thì vào trang tài khoản', async ({ page }) => {
  await page.goto('/dang-nhap?next=/tai-khoan');
  await page.getByLabel('Email').fill('minh.nguyen@gmail.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('matkhau123');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/\/tai-khoan$/);
  await expect(page.getByLabel('Họ tên')).toHaveValue('Nguyễn Văn Minh');
});

test('Đăng ký: trống, lỗi kiểm tra, email đã dùng', async ({ page }) => {
  await page.goto('/dang-ky');
  await expect(page.getByRole('heading', { name: 'Tạo tài khoản' })).toBeVisible();
  await shot(page, '03-dang-ky');

  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page.getByText('Bạn cần xác nhận đã đủ 16 tuổi')).toBeVisible();
  await shot(page, '04-dang-ky-loi');

  await page.getByLabel('Họ tên').fill('Nguyễn Văn Minh');
  await page.getByLabel('Email').fill('minh.nguyen@gmail.com');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Matkhau123');
  await page.getByRole('checkbox', { name: /đủ 16 tuổi/ }).check();
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(alert(page)).toContainText('Email đã được sử dụng');
  await shot(page, '05-dang-ky-email-da-dung');
});

test('Xác thực email: chờ trong hộp thư, link hỏng', async ({ page }) => {
  await page.goto('/xac-thuc-email?email=minh.nguyen@gmail.com');
  await expect(page.getByRole('heading', { name: 'Kiểm tra hộp thư của bạn' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Gửi lại email \(sau \d+ giây\)/ })).toBeDisabled();
  await shot(page, '06-xac-thuc-email');

  await page.goto('/xac-thuc-email?token=abc');
  await expect(page.getByRole('heading', { name: 'Link đã hết hạn hoặc không hợp lệ' })).toBeVisible();
  await expect(page).toHaveURL(/\/xac-thuc-email$/);
  await shot(page, '07-xac-thuc-email-link-hong');
});

test('Quên mật khẩu: form, lỗi kiểm tra, đã gửi', async ({ page }) => {
  await page.goto('/quen-mat-khau');
  await expect(page.getByRole('heading', { name: 'Quên mật khẩu?' })).toBeVisible();
  await shot(page, '08-quen-mat-khau');

  await page.getByLabel('Email').fill('abc');
  await page.getByRole('button', { name: 'Gửi link đặt lại' }).click();
  await expect(page.getByText('Email không hợp lệ')).toBeVisible();

  await page.getByLabel('Email').fill('minh.nguyen@gmail.com');
  await page.getByRole('button', { name: 'Gửi link đặt lại' }).click();
  await expect(page.getByRole('heading', { name: 'Đã gửi hướng dẫn đặt lại' })).toBeVisible();
  await shot(page, '09-quen-mat-khau-da-gui');
});

test('Đặt lại mật khẩu: form có độ mạnh, link hết hạn', async ({ page }) => {
  await page.goto('/dat-lai-mat-khau?token=xyz');
  await expect(page).toHaveURL(/\/dat-lai-mat-khau$/);
  await page.getByLabel('Mật khẩu mới').fill('Matkhau123');
  await page.getByLabel('Nhập lại mật khẩu').fill('Matkhau12');
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await expect(page.getByText('Mật khẩu nhập lại không khớp')).toBeVisible();
  await shot(page, '10-dat-lai-mat-khau');

  await page.goto('/dat-lai-mat-khau');
  await expect(page.getByRole('heading', { name: 'Link đã hết hạn hoặc đã được dùng' })).toBeVisible();
  await shot(page, '11-dat-lai-mat-khau-het-han');
});

test('Tài khoản: đã tải, hộp xóa tài khoản', async ({ page }) => {
  await loggedIn(page);
  await page.goto('/tai-khoan');
  await expect(page.getByLabel('Họ tên')).toHaveValue('Nguyễn Văn Minh');
  await shot(page, '12-tai-khoan');

  if (isMobile()) {
    await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeHidden();
    await expect(page.getByRole('navigation', { name: 'Điều hướng nhanh' })).toBeVisible();
    const header = await page.locator('header').first().boundingBox();
    expect(header?.height).toBe(56);
  } else {
    await expect(page.getByRole('link', { name: 'Tài khoản' })).toHaveAttribute('aria-current', 'page');
  }

  await page.getByRole('button', { name: 'Xóa tài khoản' }).click();
  const dialog = page.getByRole('dialog', { name: 'Xóa tài khoản?' });
  await expect(dialog.getByLabel('Nhập mật khẩu để xác nhận')).toBeFocused();
  await shot(page, '13-tai-khoan-hop-xoa');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('Hồ sơ: sửa họ tên, tên ở khung ứng dụng đổi ngay (spec ho-so-mat-khau)', async ({ page }) => {
  await loggedIn(page);
  await page.goto('/tai-khoan');
  const name = page.getByLabel('Họ tên');
  await expect(name).toHaveValue('Nguyễn Văn Minh');
  await expect(page.getByRole('button', { name: 'Lưu hồ sơ' })).toBeDisabled();
  await name.fill('Nguyễn Minh');
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click();
  await expect(page.getByText('Đã lưu hồ sơ.')).toBeVisible();
  await expect(page.getByText('Nguyễn Văn Minh')).toHaveCount(0);
  await shot(page, '14-tai-khoan-da-luu-ho-so');
});

test('Đổi mật khẩu: sai mật khẩu hiện tại báo dưới ô; đúng thì lưu token mới (spec ho-so-mat-khau)', async ({ page }) => {
  await loggedIn(page);
  await page.goto('/tai-khoan');
  const fill = async (current: string) => {
    await page.getByLabel('Mật khẩu hiện tại').fill(current);
    await page.getByLabel('Mật khẩu mới', { exact: true }).fill('MatKhauMoi@2');
    await page.getByLabel('Nhập lại mật khẩu mới').fill('MatKhauMoi@2');
    await page.getByRole('button', { name: 'Cập nhật mật khẩu' }).click();
  };
  await fill('SaiMatKhau1');
  await expect(page.getByText('Mật khẩu hiện tại không đúng')).toBeVisible();
  await shot(page, '15-doi-mat-khau-sai');
  expect(await page.evaluate(() => localStorage.getItem('interviewhub.token'))).toBe('tok');

  await fill('MatKhauCu@1');
  await expect(page.getByText(/Các thiết bị khác đã được đăng xuất/)).toBeVisible();
  await expect(page.getByLabel('Mật khẩu hiện tại')).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('interviewhub.token'))).toBe('tok-doi');
  await shot(page, '15-doi-mat-khau-xong');
});

test('Đăng ký mới → kiểm tra hộp thư → bấm link trong email → đã xác thực → trang chủ hết dải nhắc', async ({ page }) => {
  await page.goto('/dang-ky');
  await page.getByLabel('Họ tên').fill('Trần Lan');
  await page.getByLabel('Email').fill('lan.moi@devmail.vn');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Matkhau123');
  await page.getByRole('checkbox', { name: /đủ 16 tuổi/ }).check();
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();

  await expect(page).toHaveURL(/\/xac-thuc-email\?email=/);
  await expect(page.getByText('lan.moi@devmail.vn')).toBeVisible();
  await expect(page.getByRole('button', { name: /Gửi lại email \(sau \d+ giây\)/ })).toBeDisabled();

  await page.goto('/xac-thuc-email?token=dung');
  await expect(page.getByRole('heading', { name: 'Email đã được xác thực' })).toBeVisible();
  await expect(page).toHaveURL(/\/xac-thuc-email$/);
  await shot(page, '14-xac-thuc-thanh-cong');
  await page.getByRole('link', { name: 'Tiếp tục' }).click();
  await expect(page).toHaveURL(/\/trang-chu$/);
  await expect(page.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Xác minh email' })).toHaveCount(0);
});

test('Đặt lại mật khẩu bằng link đúng: thành công', async ({ page }) => {
  await page.goto('/dat-lai-mat-khau?token=dung');
  await page.getByLabel('Mật khẩu mới').fill('Matkhau456');
  await page.getByLabel('Nhập lại mật khẩu').fill('Matkhau456');
  await page.getByRole('button', { name: 'Đặt lại mật khẩu' }).click();
  await expect(page.getByRole('heading', { name: 'Đổi mật khẩu thành công' })).toBeVisible();
  await shot(page, '15-dat-lai-mat-khau-thanh-cong');
});

test('Xóa tài khoản: sai mật khẩu báo trong hộp; đúng thì về trang giới thiệu, đã đăng xuất', async ({ page }) => {
  await loggedIn(page);
  await page.goto('/tai-khoan');
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click();
  const dialog = page.getByRole('dialog', { name: 'Xóa tài khoản?' });
  await dialog.getByLabel('Nhập mật khẩu để xác nhận').fill('sai');
  await dialog.getByRole('button', { name: 'Xóa vĩnh viễn' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Mật khẩu không đúng');
  await shot(page, '16-xoa-tai-khoan-sai-mat-khau');

  await dialog.getByLabel('Nhập mật khẩu để xác nhận').fill('matkhau123');
  await dialog.getByRole('button', { name: 'Xóa vĩnh viễn' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => localStorage.getItem('interviewhub.token'))).toBeNull();
});

test('Tài khoản: chưa đăng nhập thì về trang đăng nhập', async ({ page }) => {
  await page.goto('/tai-khoan');
  await expect(page).toHaveURL(/\/dang-nhap/);
});
