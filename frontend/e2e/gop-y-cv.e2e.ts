import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/gop-y-cv (FR-40, màn 18): Playwright với API giả, chạy ở desktop 1366 và mobile 390. */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const T0 = '2026-12-16T03:00:00.000Z';
const TEXT = [
  'Trần Thị Lan – Backend Developer (Fresher)',
  'Điện thoại: [đã ẩn] – Email: [đã ẩn]',
  'Kinh nghiệm: Tham gia phát triển hệ thống thanh toán nội bộ bằng Node.js.',
  'Tối ưu truy vấn cơ sở dữ liệu giúp API nhanh hơn.',
  'Dự án: Hệ thống đặt vé dùng NestJS và PosgreSQL.',
  'Kỹ năng: TypeScript, Git.',
].join('\n');

const RESUME = {
  id: 'r1',
  title: 'CV Lan',
  confirmedAt: T0,
  createdAt: T0,
  updatedAt: T0,
  text: TEXT,
  extracted: { summary: '', experience: [], projects: [], skills: [], education: [] },
  details: {
    fullName: '', targetRole: '', summary: '', experience: [], projects: [], education: [], certificates: [], skills: [], languages: [],
  },
  contact: { email: '', phone: '', location: '', link: '' },
  savedJob: null,
};

const REVIEW = {
  id: 'v1',
  jdText: 'Cần Docker, Redis.',
  createdAt: T0,
  summary: 'CV đọc được, nên thêm số liệu và nói rõ phần việc của bạn.',
  items: [
    {
      category: 'VAGUE',
      quote: 'Tham gia phát triển hệ thống thanh toán nội bộ bằng Node.js.',
      problem: 'Chưa rõ bạn tự làm phần nào trong hệ thống.',
      suggestion: 'Viết rõ: "Xây dựng API hoàn tiền cho hệ thống thanh toán nội bộ (Node.js)".',
    },
    {
      category: 'MISSING_METRIC',
      quote: 'giúp API nhanh hơn',
      problem: 'Chưa có con số cho kết quả.',
      suggestion: 'Ví dụ: "giảm thời gian phản hồi API từ [X] ms xuống [Y] ms".',
    },
    { category: 'TYPO', quote: 'PosgreSQL', problem: 'Viết sai tên công nghệ.', suggestion: 'Sửa thành PostgreSQL.' },
    {
      category: 'JD_MISMATCH',
      quote: 'Kỹ năng: TypeScript, Git.',
      problem: 'JD cần Docker và Redis, CV chưa nhắc tới.',
      suggestion: 'Thêm Docker, Redis vào kỹ năng nếu bạn đã dùng.',
    },
  ],
};

function backend() {
  const s = { reviews: [] as unknown[], used: 0 };
  return async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const m = req.method();
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });

    if (path === '/auth/me') return json(200, USER);
    if (path === '/notifications/unread-count') return json(200, { count: 0 });
    if (path === '/resumes/r1' && m === 'GET') return json(200, RESUME);
    if (path === '/resumes/r1/reviews' && m === 'GET') {
      return json(200, { items: s.reviews, quota: { limit: 2, usedToday: s.used, remaining: 2 - s.used } });
    }
    if (path === '/resumes/r1/reviews' && m === 'POST') {
      const body = req.postDataJSON() as { jdText?: string };
      expect(body).toEqual({ jdText: 'Cần Docker, Redis.' });
      await new Promise((r) => setTimeout(r, 300));
      s.used += 1;
      s.reviews = [REVIEW, ...s.reviews];
      return json(201, REVIEW);
    }
    return json(404, { statusCode: 404, message: `Không có ${m} ${path}` });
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

test('Trang kiểm tra CV → Góp ý CV → dán JD → thấy góp ý theo loại, câu được tô trong CV, không có điểm', async ({ page }) => {
  await page.goto('/cv/r1');
  await page.getByRole('link', { name: 'Góp ý CV' }).click();
  await expect(page).toHaveURL(/\/cv\/r1\/gop-y$/);
  await expect(page.getByText('Chưa có góp ý nào')).toBeVisible();
  await expect(page.getByText('Còn 2/2 lượt góp ý hôm nay')).toBeVisible();
  await shot(page, '68-gop-y-cv-trong');

  await page.getByLabel('Dán JD (không bắt buộc)').fill('Cần Docker, Redis.');
  await page.getByRole('button', { name: 'Góp ý CV' }).click();
  await expect(page.getByText('Câu mơ hồ (1)')).toBeVisible();
  await expect(page.getByText('Không khớp JD (1)')).toBeVisible();
  await expect(page.getByText('Còn 1/2 lượt góp ý hôm nay')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Chữ trong CV' }).locator('mark')).toHaveCount(4);
  await expect(page.locator('body')).not.toContainText('/100');
  await shot(page, '69-gop-y-cv');
});
