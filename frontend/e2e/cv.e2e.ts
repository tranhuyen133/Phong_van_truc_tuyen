import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/tai-cv (FR-38): Playwright với API giả, chạy ở desktop 1366 và mobile 390. */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const T0 = '2026-12-16T03:00:00.000Z';
const TEXT = [
  'Trần Thị Lan – Backend Developer (Fresher)',
  'Điện thoại: [đã ẩn] – Email: [đã ẩn]',
  'Kinh nghiệm: Thực tập sinh Node.js tại công ty ABC (6 tháng), viết API thanh toán.',
  'TechCorp VN – Junior Backend, 07/22? – 02/24. Đồng bộ đơn hàng với Kafka.',
  'Dự án: Hệ thống đặt vé dùng NestJS và PostgreSQL, 2.000 đơn mỗi ngày.',
  'Học vấn: Đại học Bách khoa Hà Nội.',
  'Kỹ năng: TypeScript, Docker, Git.',
  'Chứng chỉ: AWS Certified Developer – Associate',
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
const DETAILS = {
  fullName: 'Trần Thị Lan',
  targetRole: 'Backend Developer (Fresher)',
  summary: 'Backend fresher, 6 tháng thực tập Node.js.',
  experience: [
    { company: 'ABC', role: 'Thực tập sinh Node.js', period: '6 tháng', bullets: ['Viết API thanh toán'], check: null },
    {
      company: 'TechCorp VN',
      role: 'Junior Backend',
      period: '07/2022 – 02/2024',
      bullets: ['Đồng bộ đơn hàng với Kafka'],
      check: { reason: 'năm bắt đầu không rõ', quote: 'TechCorp VN – Junior Backend, 07/22? – 02/24.' },
    },
  ],
  projects: [{ name: 'Hệ thống đặt vé', tech: 'NestJS, PostgreSQL', result: '2.000 đơn mỗi ngày', check: null }],
  education: [{ school: 'Đại học Bách khoa Hà Nội', major: 'Kỹ thuật phần mềm', period: '2020 – 2024', gpa: '3.4/4.0', check: null }],
  certificates: [
    { name: 'AWS Certified Developer – Associate', year: '', check: { reason: 'chưa thấy năm cấp', quote: 'AWS Certified Developer – Associate' } },
  ],
  skills: ['TypeScript', 'Docker', 'Git'],
  languages: ['Tiếng Anh: đọc tài liệu tốt'],
};
const CONTACT = { email: 'lan.tran@vidu.test', phone: '0900 000 001', location: '', link: 'github.com/lan-tran' };
interface Job { id: string; title: string; company: string | null; jdText: string; updatedAt: string; resumeCount: number }
interface Cv {
  id: string; title: string; confirmedAt: string | null; createdAt: string; updatedAt: string; text: string;
  details: unknown; contact: unknown; savedJob: Pick<Job, 'id' | 'title' | 'company'> | null;
}
/** Thân các yêu cầu POST /practice-sessions (FR-39). */
const created: unknown[] = [];

function backend() {
  const s = {
    consent: false,
    resumes: [] as Cv[],
    jobs: [] as Job[],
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
        s.resumes.map((r) => ({
          id: r.id, title: r.title, confirmedAt: r.confirmedAt, createdAt: r.createdAt, updatedAt: r.updatedAt, savedJob: r.savedJob, latestScore: null,
        })),
      );
    }
    if (path === '/saved-jobs' && m === 'GET') return json(200, s.jobs);
    if (path === '/saved-jobs' && m === 'POST') {
      const job = { ...(req.postDataJSON() as Omit<Job, 'id'>), id: `j${s.jobs.length + 1}`, updatedAt: T0, resumeCount: 0 };
      s.jobs = [job, ...s.jobs];
      return json(201, job);
    }
    if (path === '/resumes/r1/reviews') return json(200, { items: [], quota: { limit: 2, usedToday: 0, remaining: 2 } });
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
        details: DETAILS,
        contact: CONTACT,
        savedJob: null,
        latestScore: null,
      };
      s.resumes = [r];
      return json(201, r);
    }
    if (path === '/resumes/r1' && m === 'GET') return json(200, s.resumes[0]);
    if (path === '/resumes/r1' && m === 'PATCH') {
      const { savedJobId, ...body } = req.postDataJSON() as Partial<Cv> & { savedJobId?: string | null };
      const cur = s.resumes[0];
      if (savedJobId !== undefined) cur.savedJob = s.jobs.find((j) => j.id === savedJobId) ?? null;
      s.resumes[0] = { ...cur, ...body, confirmedAt: body.details ? T0 : cur.confirmedAt };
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

test('Lưu JD, tải CV → đồng ý → kiểm tra, xác nhận, sửa → lưu → gắn JD, đối chiếu, thiết lập', async ({ page }) => {
  await page.goto('/cv');
  await expect(page.getByRole('heading', { name: 'CV của tôi', level: 1 })).toBeVisible();
  await expect(page.getByText(/Bạn chưa có CV nào/)).toBeVisible();
  await shot(page, '60-cv-trong');

  await page.getByRole('button', { name: 'Thêm JD' }).click();
  const form = page.getByRole('dialog', { name: 'Thêm mô tả công việc' });
  await form.getByLabel('Tên vị trí').fill('Backend Engineer (Go)');
  await form.getByLabel('Công ty (không bắt buộc)').fill('FinPay');
  await form.getByLabel('Mô tả công việc').fill('Cần Go, Kafka, Redis, PostgreSQL. Xử lý thanh toán độ trễ thấp, 3 năm kinh nghiệm.');
  await shot(page, '60b-them-jd');
  await form.getByRole('button', { name: 'Lưu JD' }).click();
  await expect(page.getByRole('list', { name: 'JD đã lưu' })).toContainText('Chưa gắn CV');

  await page.getByLabel('Chọn file CV (PDF hoặc DOCX, tối đa 5 MB)').setInputFiles({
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
  await expect(page.getByText('2 mục cần kiểm tra lại')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Chữ trong CV' }).locator('mark')).toHaveCount(2);
  await shot(page, '61-cv-kiem-tra');

  await page.getByRole('button', { name: 'Xác nhận đúng Công việc 2' }).click();
  await expect(page.getByText('1 mục cần kiểm tra lại')).toBeVisible();
  await page.getByRole('button', { name: 'Phóng to' }).click();
  await page.getByLabel('Thêm kỹ năng').fill('Redis');
  // Gõ dở rồi bấm Lưu luôn: kỹ năng vẫn được thêm.
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Kỹ năng' }).getByRole('listitem')).toHaveCount(4);
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu CV.' })).toBeVisible();

  await page.getByRole('link', { name: 'Quay lại CV của tôi' }).click();
  const list = page.getByRole('list', { name: 'CV đã tải' });
  await expect(list.getByRole('listitem')).toHaveCount(1);
  await expect(list).toContainText('Đã lưu');
  await list.getByRole('combobox', { name: 'JD gắn với CV Lan' }).selectOption('j1');
  await expect(list).toContainText('JD: Backend Engineer (Go) · FinPay');
  await expect(page.getByRole('list', { name: 'JD đã lưu' })).toContainText('Đã gắn 1 CV');
  await shot(page, '62-cv-danh-sach');

  await page.getByRole('link', { name: 'Đối chiếu CV với Backend Engineer (Go)' }).click();
  await expect(page.getByLabel('Dán JD (không bắt buộc)')).toHaveValue(/Cần Go, Kafka/);
  await shot(page, '62b-doi-chieu-jd');

  // FR-39: CV đã lưu xuất hiện ở trang thiết lập; chọn rồi bắt đầu thì gửi resumeId.
  await page.goto('/luyen-tap/thiet-lap');
  const pick = page.getByRole('group', { name: 'Dùng CV (không bắt buộc)' });
  await expect(pick.getByRole('radio', { name: 'Không dùng CV' })).toBeChecked();
  await pick.getByText('CV Lan', { exact: true }).click();
  await expect(pick.getByRole('radio', { name: 'CV Lan' })).toBeChecked();
  await page.getByRole('combobox', { name: 'Chọn JD đã lưu' }).selectOption('j1');
  await page.waitForTimeout(400); // chờ hiệu ứng đổi màu thẻ xong rồi mới chụp
  await shot(page, '63-thiet-lap-chon-cv');
  await page.getByRole('button', { name: 'Bắt đầu luyện' }).click();
  await expect(page.getByText('Dừng thử ở bước tạo buổi.')).toBeVisible();
  expect(created).toEqual([expect.objectContaining({ resumeId: 'r1', trackId: 't-be', jdText: expect.stringContaining('Cần Go, Kafka') })]);
});

test('Kéo thả CV: đang tải hiện 3 bước; file sai loại báo lỗi', async ({ page }) => {
  await page.goto('/cv');
  const zone = page.getByRole('region', { name: 'Tải CV lên' });
  await expect(page.getByText(/Bạn chưa có CV nào/)).toBeVisible();
  const drop = async (name: string) => {
    const dataTransfer = await page.evaluateHandle((n) => {
      const dt = new DataTransfer();
      dt.items.add(new File(['%PDF-1.4 giả'], n));
      return dt;
    }, name);
    await zone.dispatchEvent('drop', { dataTransfer });
  };
  await drop('anh.png');
  await expect(zone.getByRole('alert')).toHaveText(/Chỉ nhận file PDF hoặc DOCX/);
  await drop('CV Lan.pdf');
  await page.getByRole('dialog').getByRole('button', { name: 'Đồng ý và tải lên' }).click();
  await expect(page.getByRole('list', { name: 'Các bước xử lý CV' })).toBeVisible();
  await expect(page).toHaveURL(/\/cv\/r1$/);
});
