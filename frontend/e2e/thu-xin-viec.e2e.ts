import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/thu-xin-viec (FR-41): viết nháp thư xin việc; API giả, desktop 1366 và mobile 390. */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const RESUMES = [
  { id: 'r1', title: 'CV Backend 2026', confirmedAt: '2026-12-10T03:00:00.000Z', createdAt: '2026-12-10T02:00:00.000Z', updatedAt: '2026-12-10T03:00:00.000Z' },
  { id: 'r2', title: 'CV nháp', confirmedAt: null, createdAt: '2026-12-11T02:00:00.000Z', updatedAt: '2026-12-11T02:00:00.000Z' },
];
const LETTER = [
  'Kính gửi Bộ phận Tuyển dụng FinPay,',
  'Tôi xin ứng tuyển vị trí Backend Developer. Trong dự án API đặt hàng, tôi xây dựng dịch vụ bằng NestJS và PostgreSQL, viết test tự động và tối ưu truy vấn cho các màn lịch sử đơn hàng.',
  'JD có nhắc Kafka. Tôi chưa dùng Kafka trong dự án thật nhưng sẵn sàng học nhanh trong những tuần đầu.',
  'Tôi mong có dịp trao đổi thêm trong buổi phỏng vấn.',
  'Trân trọng,\n[Họ và tên]',
].join('\n\n');
/** Thân các yêu cầu POST /resumes/:id/cover-letter. */
const sent: unknown[] = [];

async function backend(route: Route) {
  const req = route.request();
  const path = new URL(req.url()).pathname.replace(/^\/api/, '');
  const m = req.method();
  const json = (status: number, body?: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
  if (path === '/auth/me') return json(200, USER);
  if (path === '/notifications/unread-count') return json(200, { count: 0 });
  if (path === '/resumes' && m === 'GET') return json(200, RESUMES);
  if (path === '/me/cv-ai-quota') return json(200, { limit: 2, usedToday: 1, remaining: 1 });
  if (path === '/resumes/r1/cover-letter' && m === 'POST') {
    sent.push(JSON.parse(req.postData() ?? '{}'));
    return json(200, { letter: LETTER, quota: { limit: 2, usedToday: 2, remaining: 0 } });
  }
  return json(404, { statusCode: 404, message: `Không có ${m} ${path}` });
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  sent.length = 0;
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', backend);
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

test('từ danh sách CV vào trang thư; tạo thư, hiện bản nháp và hết lượt', async ({ page }) => {
  await page.goto('/cv');
  await page.getByRole('link', { name: 'Viết thư xin việc' }).click();
  await expect(page).toHaveURL(/\/cv\/thu-xin-viec$/);
  await expect(page.getByRole('heading', { name: 'Viết thư xin việc' })).toBeVisible();
  await expect(page.getByLabel('Chọn CV').locator('option')).toHaveText(['CV Backend 2026']);
  await page.getByLabel('Mô tả công việc (JD)').fill('FinPay tuyển Backend Developer: NestJS, PostgreSQL, Kafka.');
  await page.getByRole('button', { name: 'Tạo thư' }).click();
  await expect(page.getByLabel('Bản nháp thư')).toHaveValue(LETTER);
  await expect(page.getByText('Còn 0/2 lượt AI cho CV hôm nay (dùng chung với góp ý CV).')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạo thư' })).toBeDisabled();
  expect(sent).toEqual([{ jdText: 'FinPay tuyển Backend Developer: NestJS, PostgreSQL, Kafka.', language: 'vi', tone: 'FORMAL', length: 'MEDIUM' }]);
  await shot(page, '76-thu-xin-viec');
});
