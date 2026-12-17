import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/thiet-ke-he-thong (FR-48): vị trí "Thiết kế hệ thống" ở trang chọn buổi; API giả, desktop 1366 và mobile 390. */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const TRACKS = [
  {
    id: 't-be',
    industry: 'it',
    slug: 'backend',
    nameVi: 'Lập trình viên Backend',
    nameEn: 'Backend Developer',
    levels: ['intern', 'fresher', 'junior'],
    codeRound: true,
    criteria: [],
  },
  {
    id: 't-sd',
    industry: 'it',
    slug: 'thiet-ke-he-thong',
    nameVi: 'Thiết kế hệ thống (Backend)',
    nameEn: 'System Design (Backend)',
    levels: ['junior'],
    codeRound: false,
    criteria: [
      { key: 'sd_requirements', nameVi: 'Làm rõ yêu cầu', nameEn: 'Clarifying requirements', description: '' },
      { key: 'sd_estimation', nameVi: 'Ước lượng quy mô', nameEn: 'Capacity estimation', description: '' },
      { key: 'sd_components', nameVi: 'Chọn thành phần và đánh đổi', nameEn: 'Components and trade-offs', description: '' },
      { key: 'sd_bottlenecks', nameVi: 'Xử lý điểm nghẽn', nameEn: 'Handling bottlenecks', description: '' },
    ],
  },
];
/** Thân các yêu cầu POST /practice-sessions. */
const created: unknown[] = [];

async function backend(route: Route) {
  const req = route.request();
  const path = new URL(req.url()).pathname.replace(/^\/api/, '');
  const m = req.method();
  const json = (status: number, body?: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
  if (path === '/auth/me') return json(200, USER);
  if (path === '/notifications/unread-count') return json(200, { count: 0 });
  if (path === '/tracks') return json(200, TRACKS);
  if (path === '/me/practice-quota') return json(200, { limit: 3, usedToday: 0, remaining: 3 });
  if (path === '/resumes' && m === 'GET') return json(200, []);
  if (path === '/practice-sessions' && m === 'POST') {
    created.push(JSON.parse(req.postData() ?? '{}'));
    return json(400, { statusCode: 400, message: 'Dừng thử ở bước tạo buổi.' });
  }
  return json(404, { statusCode: 404, message: `Không có ${m} ${path}` });
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  created.length = 0;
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

test('chọn "Thiết kế hệ thống": chỉ cấp Junior, không có vòng code; bắt đầu gửi buổi hỏi đáp', async ({ page }) => {
  await page.goto('/luyen-tap/thiet-lap');
  const tracks = page.getByRole('group', { name: 'Vị trí' });
  await expect(page.getByRole('radio', { name: 'Vòng code' })).toBeVisible();
  await tracks.getByText('Thiết kế hệ thống (Backend)', { exact: true }).click();
  await expect(tracks.getByRole('radio', { name: /Thiết kế hệ thống/ })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Vòng code' })).toHaveCount(0);
  const levels = page.getByRole('group', { name: 'Cấp độ' });
  await expect(levels.getByRole('radio')).toHaveCount(1);
  await expect(levels.getByRole('radio', { name: /Junior/ })).toBeChecked();
  await page.waitForTimeout(400); // chờ hiệu ứng đổi màu thẻ xong rồi mới chụp
  await shot(page, '75-thiet-lap-thiet-ke-he-thong');
  await page.getByRole('button', { name: 'Bắt đầu buổi luyện' }).click();
  await expect(page.getByText('Dừng thử ở bước tạo buổi.')).toBeVisible();
  expect(created).toEqual([{ trackId: 't-sd', level: 'junior', language: 'vi', mainQuestionCount: 5 }]);
});
