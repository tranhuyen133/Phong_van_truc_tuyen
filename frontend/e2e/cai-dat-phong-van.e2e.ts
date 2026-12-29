import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/cai-dat-phong-van: Cài đặt, Thành viên, Mẫu scorecard, nhận lời mời. API giả có trạng thái, 1366 và 390. */

const crit = (name: string, required: boolean, levels: string[]) => ({ name, required, levels });
const BACKEND = [
  crit('Giải quyết vấn đề', true, ['Không tách được bài toán, cần hướng dẫn toàn bộ hướng đi.', 'Tìm được hướng đúng nhưng xử lý thiếu trường hợp biên.', 'Phân tích rõ độ phức tạp và tự tối ưu giải pháp hợp lý.', 'Chủ động đề xuất nhiều phương án và đánh đổi rõ ràng.']),
  crit('Chất lượng code', true, ['Mã rối, nhiều lỗi cú pháp hoặc không chạy được test cơ bản.', 'Chạy đúng luồng chính nhưng tên biến và cấu trúc còn rời rạc.', 'Code sạch, tách hàm gọn và xử lý lỗi đầu vào đầy đủ.', 'Chuẩn production, dễ kiểm thử và đọc hiểu ngay lần đầu.']),
];
const seed = () => ({
  ws: { name: 'Công ty Demo', emailDomain: 'congtydemo.vn' as string | null, language: 'vi', retentionDays: 180, logoUpdatedAt: null as string | null },
  members: [
    { id: 'u1', name: 'Trần Minh', emailMasked: 'mi***@congtydemo.vn', role: 'ADMIN', joinedAt: '2026-03-12T03:00:00.000Z' as string | null },
    { id: 'u2', name: 'Phạm Thu Hà', emailMasked: 'ha***@congtydemo.vn', role: 'INTERVIEWER', joinedAt: '2026-08-19T03:00:00.000Z' },
  ],
  invites: [{ id: 'i1', emailMasked: 'qu***@congtydemo.vn', expiresAt: '2027-01-05T03:00:00.000Z', expired: false, sent: true }],
  templates: [
    { id: 't1', name: 'Backend chuẩn', isDefault: true, criteria: BACKEND },
    { id: 't2', name: 'Frontend', isDefault: false, criteria: BACKEND.slice(0, 1) },
    { id: 't3', name: 'Thực tập sinh', isDefault: false, criteria: BACKEND.slice(1) },
  ],
  role: 'ADMIN',
});
let db = seed();
const errors: string[] = [];

async function backend(route: Route) {
  const req = route.request();
  const path = new URL(req.url()).pathname.replace(/^\/api/, '');
  const key = `${req.method()} ${path}`;
  const json = (status: number, body?: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
  const body = () => JSON.parse(req.postData() ?? '{}');
  switch (key) {
    case 'GET /auth/me':
      return json(200, { id: 'u1', email: 'minh@congtydemo.vn', name: 'Trần Minh', role: db.role, emailVerified: true, twoFactorEnabled: true });
    case 'GET /admin/workspace':
      return json(200, db.ws);
    case 'PATCH /admin/workspace':
      return json(200, Object.assign(db.ws, body()));
    case 'GET /admin/members':
      return json(200, { members: db.members, invites: db.invites });
    case 'POST /admin/members/invites':
      db.invites.push({ ...db.invites[0], id: 'i2', emailMasked: 'li***@congtydemo.vn' });
      return json(200, { results: (body().emails as string[]).map((email, i) => ({ email, status: i === 0 ? 'INVITED' : 'WRONG_DOMAIN' })) });
    case 'DELETE /admin/interviewers/u2':
      db.members = db.members.filter((m) => m.id !== 'u2');
      return json(204);
    case 'GET /admin/scorecard-templates':
      return json(200, db.templates);
    case 'PUT /admin/scorecard-templates/t1':
      return json(200, Object.assign(db.templates[0], body()));
    case 'GET /member-invites/abc':
      return json(200, { workspaceName: 'Công ty Demo', hasLogo: false, emailMasked: 'mi***@congtydemo.vn', expiresAt: '2027-01-05T03:00:00.000Z' });
    case 'POST /member-invites/abc/accept':
      db.role = 'INTERVIEWER';
      return json(200, { ok: true });
    case 'GET /interviewer/questions':
    case 'GET /tracks':
      return json(200, []);
    default:
      return json(404, { statusCode: 404, message: 'Lời mời không tồn tại, đã hết hạn hoặc đã dùng.' });
  }
}

async function open(page: Page, url: string, signedIn = true) {
  db = seed();
  errors.length = 0;
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', backend);
  if (signedIn) await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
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

test('Cài đặt: sửa tên, giảm ngày lưu phải xác nhận; rời trang khi chưa lưu thì hỏi', async ({ page }) => {
  await open(page, '/quan-tri/cai-dat');
  const name = page.getByRole('textbox', { name: 'Tên tổ chức', exact: true });
  await expect(name).toHaveValue('Công ty Demo');
  await shot(page, '83-cai-dat');
  await name.fill('Công ty Mới');
  page.once('dialog', (d) => void d.dismiss());
  await page.getByRole('navigation', { name: 'Mục cài đặt' }).getByRole('link', { name: 'Thành viên' }).click();
  await expect(page).toHaveURL(/\/quan-tri\/cai-dat$/);
  await expect(name).toHaveValue('Công ty Mới');
  await page.getByRole('radio', { name: '30 ngày' }).check();
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click();
  await page.getByRole('button', { name: 'Xác nhận giảm' }).click();
  await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible();
  expect(db.ws).toMatchObject({ name: 'Công ty Mới', retentionDays: 30 });
});

test('Thành viên: đường dẫn cũ chuyển tới đây; mời, xem kết quả từng email, thu hồi', async ({ page }) => {
  await open(page, '/quan-tri/phong-van-vien');
  await expect(page).toHaveURL(/\/quan-tri\/cai-dat\/thanh-vien$/);
  const table = page.getByRole('table', { name: 'Danh sách thành viên' });
  await expect(table.getByText('Đang chờ')).toBeVisible();
  await page.getByRole('textbox', { name: 'Địa chỉ email' }).fill('linh@congtydemo.vn, an@noikhac.vn,');
  await shot(page, '84-thanh-vien');
  await page.getByRole('button', { name: 'Gửi lời mời' }).click();
  await expect(page.getByRole('list', { name: 'Kết quả mời' })).toContainText('an@noikhac.vn: sai tên miền');
  await expect(table.getByText('li***@congtydemo.vn')).toBeVisible();
  await page.getByRole('button', { name: 'Thu hồi Phạm Thu Hà' }).click();
  await page.getByRole('button', { name: 'Xác nhận thu hồi' }).click();
  await expect(table.getByText('Phạm Thu Hà')).toHaveCount(0);
});

test('Mẫu scorecard: đổi thứ tự, lưu', async ({ page }) => {
  await open(page, '/quan-tri/cai-dat/mau-scorecard');
  await expect(page.getByRole('textbox', { name: 'Tên tiêu chí 1' })).toHaveValue('Giải quyết vấn đề');
  await shot(page, '85-mau-phieu-cham');
  // Máy tính kéo thả; điện thoại không có tay kéo nên bấm mũi tên.
  if ((page.viewportSize()?.width ?? 0) > 768) {
    await page.getByRole('group', { name: 'Tiêu chí 2' }).getByTitle('Kéo để đổi thứ tự').dragTo(page.getByRole('group', { name: 'Tiêu chí 1' }));
  } else {
    await page.getByRole('button', { name: 'Đưa tiêu chí 2 lên' }).click();
  }
  await expect(page.getByRole('textbox', { name: 'Tên tiêu chí 1' })).toHaveValue('Chất lượng code');
  await page.getByRole('button', { name: 'Lưu mẫu' }).click();
  await expect(page.getByText('Đã lưu mẫu.')).toBeVisible();
  expect(db.templates[0].criteria.map((c) => c.name)).toEqual(['Chất lượng code', 'Giải quyết vấn đề']);
});

test('Nhận lời mời: chưa đăng nhập thì mời đăng nhập; đã đăng nhập thì nhận và vào ngân hàng câu hỏi', async ({ page }) => {
  await open(page, '/tham-gia/abc', false);
  await expect(page.getByRole('link', { name: 'Đăng nhập để nhận' })).toHaveAttribute('href', '/dang-nhap?next=%2Ftham-gia%2Fabc');
  await page.evaluate(() => localStorage.setItem('interviewhub.token', 'tok'));
  db.role = 'JOB_SEEKER';
  await page.reload();
  await expect(page.getByRole('button', { name: 'Nhận lời mời' })).toBeVisible();
  await shot(page, '86-nhan-loi-moi');
  await page.getByRole('button', { name: 'Nhận lời mời' }).click();
  await expect(page).toHaveURL(/\/phong-van\/cau-hoi$/);
});

test('Link lời mời hỏng', async ({ page }) => {
  await open(page, '/tham-gia/khong-co', false);
  await expect(page.getByRole('heading', { name: 'Lời mời không dùng được' })).toBeVisible();
});
