import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/tai-cv (FR-38): Playwright với API giả, chạy ở desktop 1366 và mobile 390. */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const T0 = '2026-12-16T03:00:00.000Z';
const TEXT = [
  'Trần Thị Lan – Backend Developer (Fresher)',
  'Điện thoại: [đã ẩn] – Email: [đã ẩn]',
  'Kinh nghiệm: Thực tập sinh Node.js tại công ty ABC (6 tháng), viết API thanh toán.',
  'Dự án: Hệ thống đặt vé dùng NestJS và PostgreSQL, 2.000 đơn mỗi ngày.',
  'Học vấn: Đại học Bách khoa Hà Nội.',
  'Kỹ năng: TypeScript, Docker, Git.',
].join('\n');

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
];
/** Thân các yêu cầu POST /practice-sessions (FR-39). */
const created: unknown[] = [];

function backend() {
  const s = {
    consent: false,
    resumes: [] as { id: string; title: string; confirmedAt: string | null; createdAt: string; updatedAt: string; text: string; extracted: unknown }[],
    saved: null as unknown,
    created: null as unknown,
  };
  return async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const m = req.method();
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });

    if (path === '/auth/me') return json(200, USER);
    if (path === '/me/resume-consent') {
      s.consent = true;
      return json(200, { resumeConsentAt: T0 });
    }
    if (path === '/resumes' && m === 'GET') {
      return json(
        200,
        s.resumes.map((r) => ({ id: r.id, title: r.title, confirmedAt: r.confirmedAt, createdAt: r.createdAt, updatedAt: r.updatedAt })),
      );
    }
    if (path === '/tracks') return json(200, TRACKS);
    if (path === '/me/practice-quota') return json(200, { limit: 3, usedToday: 0, remaining: 3 });
    if (path === '/practice-sessions' && m === 'POST') {
      created.push(req.postDataJSON());
      // Dừng ở đây: chỉ cần kiểm thân yêu cầu; phòng luyện đã có test riêng.
      return json(422, { statusCode: 422, message: 'Dừng thử ở bước tạo buổi.' });
    }
    if (path === '/resumes' && m === 'POST') {
      if (!s.consent) return json(403, { statusCode: 403, code: 'RESUME_CONSENT_REQUIRED', message: 'Bạn cần đồng ý.' });
      await new Promise((r) => setTimeout(r, 300));
      const r = {
        id: 'r1',
        title: 'CV Lan',
        confirmedAt: null,
        createdAt: T0,
        updatedAt: T0,
        text: TEXT,
        extracted: {
          summary: 'Backend fresher, 6 tháng thực tập Node.js.',
          experience: ['Thực tập sinh Node.js tại ABC (6 tháng)'],
          projects: ['Hệ thống đặt vé (NestJS, PostgreSQL)'],
          skills: ['TypeScript', 'Docker', 'Git'],
          education: ['Đại học Bách khoa Hà Nội'],
        },
      };
      s.resumes = [r];
      return json(201, r);
    }
    if (path === '/resumes/r1' && m === 'GET') return json(200, s.resumes[0]);
    if (path === '/resumes/r1' && m === 'PATCH') {
      const body = req.postDataJSON() as { title: string; extracted: unknown };
      s.saved = body;
      s.resumes[0] = { ...s.resumes[0], ...body, confirmedAt: T0 };
      return json(200, s.resumes[0]);
    }
    return json(404, { statusCode: 404, message: 'Not Found' });
  };
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  created.length = 0;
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

test('Tải CV → đồng ý → kiểm tra, sửa → lưu → danh sách thấy "Đã lưu"', async ({ page }) => {
  await page.goto('/cv');
  await expect(page.getByRole('heading', { name: 'CV của tôi', level: 1 })).toBeVisible();
  await expect(page.getByText(/Bạn chưa có CV nào/)).toBeVisible();
  await shot(page, '60-cv-trong');

  await page.getByLabel('Chọn file CV (PDF hoặc DOCX, tối đa 2 MB)').setInputFiles({
    name: 'CV Lan.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 giả'),
  });
  const dialog = page.getByRole('dialog', { name: 'Cho phép gửi CV tới AI?' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Đồng ý và tải lên' }).click();

  await expect(page).toHaveURL(/\/cv\/r1$/);
  await expect(page.getByRole('region', { name: 'Chữ trong CV' })).toContainText('Điện thoại: [đã ẩn]');
  await expect(page.getByText('Chưa kiểm tra')).toBeVisible();
  await shot(page, '61-cv-kiem-tra');

  await page.getByRole('button', { name: 'Thêm kỹ năng' }).click();
  await page.getByRole('textbox', { name: 'Kỹ năng 4', exact: true }).fill('Redis');
  await page.getByRole('button', { name: 'Lưu CV' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu CV.' })).toBeVisible();

  await page.getByRole('link', { name: 'Quay lại CV của tôi' }).click();
  const list = page.getByRole('list', { name: 'CV đã tải' });
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list).toContainText('Đã lưu');
  await shot(page, '62-cv-danh-sach');

  // FR-39: CV đã lưu xuất hiện ở trang thiết lập; chọn rồi bắt đầu thì gửi resumeId.
  await page.goto('/luyen-tap/thiet-lap');
  const pick = page.getByRole('group', { name: 'Dùng CV (không bắt buộc)' });
  await expect(pick.getByRole('radio', { name: 'Không dùng CV' })).toBeChecked();
  await pick.getByText('CV Lan', { exact: true }).click();
  await expect(pick.getByRole('radio', { name: 'CV Lan' })).toBeChecked();
  await page.waitForTimeout(400); // chờ hiệu ứng đổi màu thẻ xong rồi mới chụp
  await shot(page, '63-thiet-lap-chon-cv');
  await page.getByRole('button', { name: 'Bắt đầu buổi luyện' }).click();
  await expect(page.getByText('Dừng thử ở bước tạo buổi.')).toBeVisible();
  expect(created).toEqual([expect.objectContaining({ resumeId: 'r1', trackId: 't-be' })]);
});
