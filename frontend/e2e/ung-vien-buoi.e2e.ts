import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/khong-gian-phong-van-vien, giai đoạn 2: ứng viên, tạo buổi, chi tiết buổi, trang lời mời. API giả có trạng thái, 1366 và 390. */

const DAY = 24 * 60 * 60 * 1000;
const SOON = new Date(Math.ceil(Date.now() / DAY) * DAY + 2 * DAY + 7 * 60 * 60 * 1000).toISOString();
const candidate = (id: string, name: string, email: string, position: string, interviewCount: number) => ({
  id, name, email, position, yearsExperience: 4, skills: ['Go', 'PostgreSQL'], note: null, interviewCount,
  lastInterview: interviewCount ? { id: 'b0', startsAt: '2026-12-10T07:00:00.000Z' } : null,
});
const question = (id: string, title: string, difficulty: string, tags: string[]) => ({
  id, title, difficulty, tags, type: 'ALGORITHM', active: true, correctRate: null, sessionCount: 0,
});
const QUESTIONS = [
  question('q1', 'Tổng hai số', 'EASY', ['Mảng']),
  question('q2', 'Đảo ngược danh sách liên kết', 'EASY', ['Danh sách']),
  question('q3', 'Đường đi ngắn nhất', 'HARD', ['Đồ thị']),
];
const LEVELS = ['Cần hướng dẫn toàn bộ.', 'Đúng hướng, thiếu trường hợp biên.', 'Phân tích rõ, tự tối ưu.', 'Nêu nhiều phương án và đánh đổi.'];

const seed = () => ({
  candidates: [
    candidate('c1', 'Nguyễn Lan', 'lan.nguyen@email.vn', 'Backend Developer', 1),
    candidate('c2', 'Phạm Đức Huy', 'huy.pham@email.vn', 'Frontend Developer', 0),
  ],
  interview: null as Record<string, unknown> | null,
  sent: null as Record<string, unknown> | null,
  conflictOnce: true,
  state: 'PENDING',
});
let db = seed();
const errors: string[] = [];

function created(body: Record<string, never>) {
  const b = body as unknown as { title: string; position: string; startsAt: string; durationMin: number; meetingUrl: string; note: string; candidate: { name: string; email: string }; questionIds: string[] };
  return {
    id: 'b1', title: b.title, position: b.position, startsAt: new Date(b.startsAt).toISOString(), durationMin: b.durationMin, status: 'SCHEDULED',
    meetingUrl: b.meetingUrl, note: b.note || null, scorecardName: 'Backend chuẩn',
    criteria: [{ name: 'Giải quyết vấn đề', required: true, levels: LEVELS }, { name: 'Giao tiếp', required: false, levels: LEVELS }],
    candidate: { ...candidate('c1', b.candidate.name, b.candidate.email, b.position, 2) },
    participants: [{ id: 'u1', name: 'Trần Minh', role: 'HOST' }, { id: 'u2', name: 'Phạm Thu Hà', role: 'INTERVIEWER' }, { id: 'u3', name: 'Lê Thảo Vy', role: 'OBSERVER' }],
    questions: b.questionIds.map((id) => QUESTIONS.find((q) => q.id === id)),
    others: [{ id: 'b0', title: 'Vòng sơ loại', startsAt: '2026-12-10T07:00:00.000Z', status: 'ENDED' }],
  };
}

async function backend(route: Route) {
  const req = route.request();
  const url = new URL(req.url());
  const path = url.pathname.replace(/^\/api/, '');
  const json = (status: number, body?: unknown) =>
    route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
  const body = () => JSON.parse(req.postData() ?? '{}');
  switch (`${req.method()} ${path}`) {
    case 'GET /auth/me':
      return json(200, { id: 'u1', email: 'minh@congtydemo.vn', name: 'Trần Minh', role: 'INTERVIEWER', emailVerified: true, twoFactorEnabled: true });
    case 'GET /tracks':
      return json(200, [{ id: 't1', slug: 'backend', industry: 'it', nameVi: 'Backend', nameEn: 'Backend', levels: [], codeRound: true, criteria: [] }]);
    case 'GET /interviewer/questions':
      return json(200, QUESTIONS);
    case 'GET /interviewer/colleagues':
      return json(200, [{ id: 'u2', name: 'Phạm Thu Hà' }, { id: 'u3', name: 'Lê Thảo Vy' }]);
    case 'GET /interviewer/scorecard-templates':
      return json(200, [{ id: 'm1', name: 'Backend chuẩn', isDefault: true, criteriaCount: 2 }]);
    case 'GET /interviewer/candidates': {
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      const items = db.candidates.filter((c) => c.email.includes(q) || c.name.toLowerCase().includes(q));
      return json(200, { items, total: items.length, positions: ['Backend Developer', 'Frontend Developer'] });
    }
    case 'POST /interviewer/candidates':
      db.candidates.push(candidate('c3', body().name, body().email, body().position, 0));
      return json(201, db.candidates.at(-1));
    case 'DELETE /interviewer/candidates/c2':
      db.candidates = db.candidates.filter((c) => c.id !== 'c2');
      return json(204);
    case 'POST /interviewer/interviews':
      if (db.conflictOnce) {
        db.conflictOnce = false;
        return json(409, { statusCode: 409, code: 'SCHEDULE_CONFLICT', message: 'Giờ này bị trùng lịch của Phạm Thu Hà.' });
      }
      db.sent = body();
      db.interview = created(body());
      return json(201, { id: 'b1', emailSent: true });
    case 'GET /interviewer/interviews/b1':
      return json(200, { ...db.interview, invite: { state: 'PENDING', sentAt: '2026-12-30T03:00:00.000Z', respondedAt: null } });
    case 'POST /interviewer/interviews/b1/resend-invite':
      return json(200, { emailSent: true });
    case 'GET /invites/abc':
      return json(200, {
        workspaceName: 'Công ty Demo', hasLogo: false, retentionDays: 90, candidateName: 'Nguyễn Lan', title: 'Phỏng vấn Backend Developer',
        startsAt: SOON, durationMin: 60, meetingUrl: 'https://meet.example.vn/abc', interviewers: ['Trần Minh', 'Phạm Thu Hà'], state: db.state, canRespond: true,
      });
    case 'POST /invites/abc/respond':
      db.state = body().answer;
      return json(200, { state: db.state });
    default:
      return json(404, { statusCode: 404, message: 'Lời mời không tồn tại hoặc đã hết hạn.' });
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
  // Về đầu trang: thanh trên cùng dính theo cuộn, chụp cả trang sẽ thấy nó nằm giữa ảnh.
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    return document.fonts.ready.then(() => undefined);
  });
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true });
}

test('Ứng viên: xem, tìm, thêm, xóa có hỏi lại', async ({ page }) => {
  await open(page, '/phong-van/ung-vien');
  const table = page.getByRole('table', { name: 'Ứng viên' });
  await expect(table.getByText('Nguyễn Lan')).toBeVisible();
  await shot(page, '88-ung-vien');
  await page.getByLabel('Tìm theo tên hoặc email').fill('huy');
  await expect(table.getByText('Nguyễn Lan')).toHaveCount(0);
  await page.getByLabel('Tìm theo tên hoặc email').fill('');
  await page.getByRole('button', { name: 'Thêm ứng viên' }).click();
  const box = page.getByRole('dialog', { name: 'Thêm ứng viên' });
  await box.getByLabel('Họ tên').fill('Vũ An');
  await box.getByLabel('Email').fill('an.vu@email.vn');
  await box.getByLabel('Vị trí ứng tuyển').fill('QA');
  await shot(page, '89-them-ung-vien');
  await box.getByRole('button', { name: 'Lưu' }).click();
  await expect(table.getByText('Vũ An')).toBeVisible();
  await page.getByRole('button', { name: 'Xóa Phạm Đức Huy' }).click();
  await page.getByRole('button', { name: 'Xóa hẳn' }).click();
  await expect(table.getByText('Phạm Đức Huy')).toHaveCount(0);
});

test('Tạo buổi: trùng lịch báo tại chỗ, sửa giờ rồi gửi; tới trang chi tiết, gửi lại lời mời', async ({ page }) => {
  await open(page, '/phong-van/buoi/moi');
  await page.getByLabel('Tiêu đề').fill('Phỏng vấn Backend Developer');
  await page.getByLabel('Vị trí ứng tuyển').fill('Backend Developer');
  await page.getByLabel('Ngày', { exact: true }).fill(SOON.slice(0, 10));
  await page.getByLabel('Giờ bắt đầu').fill('14:00');
  await page.getByLabel('Link họp').fill('https://meet.example.vn/abc');
  await page.getByLabel('Họ tên ứng viên').fill('Lan');
  await page.getByRole('button', { name: /Nguyễn Lan.*lan\.nguyen/ }).click();
  await expect(page.getByText(/Đã có hồ sơ Nguyễn Lan/)).toBeVisible();
  await page.getByRole('group', { name: 'Người phỏng vấn cùng' }).getByText('Phạm Thu Hà').click();
  await page.getByRole('group', { name: 'Quan sát viên' }).getByText('Lê Thảo Vy').click();
  await page.getByRole('button', { name: 'Thêm Tổng hai số' }).click();
  await page.getByRole('button', { name: 'Thêm Đường đi ngắn nhất' }).click();
  await page.getByRole('button', { name: 'Đưa Đường đi ngắn nhất lên' }).click();
  await page.getByRole('button', { name: 'Lưu và gửi lời mời' }).click();
  await expect(page.getByText('Giờ này bị trùng lịch của Phạm Thu Hà.')).toBeVisible();
  await shot(page, '90-tao-buoi');
  await page.getByLabel('Giờ bắt đầu').fill('16:00');
  await page.getByRole('button', { name: 'Lưu và gửi lời mời' }).click();
  await expect(page).toHaveURL(/\/phong-van\/buoi\/b1$/);
  expect(db.sent).toMatchObject({ startsAt: `${SOON.slice(0, 10)}T16:00:00+07:00`, interviewerIds: ['u2'], observerIds: ['u3'], questionIds: ['q3', 'q1'] });
  await expect(page.getByText(/16:00–17:00/)).toBeVisible();
  await shot(page, '91-chi-tiet-buoi');
  await page.getByRole('tab', { name: 'Phiếu chấm' }).click();
  await shot(page, '92-chi-tiet-phieu-cham');
  await page.getByRole('tab', { name: 'Lời mời' }).click();
  await page.getByRole('button', { name: 'Gửi lại lời mời' }).click();
  await expect(page.getByText(/Đã gửi lại/)).toBeVisible();
  await shot(page, '93-chi-tiet-loi-moi');
});

test('Lời mời của ứng viên: không đăng nhập, xác nhận rồi đổi ý', async ({ page }) => {
  await open(page, '/loi-moi/abc', false);
  await expect(page.getByRole('heading', { level: 1, name: 'Phỏng vấn Backend Developer' })).toBeVisible();
  await shot(page, '94-loi-moi');
  // Đủ cao để bấm bằng ngón tay, cả khi các nút xếp dọc trên điện thoại.
  for (const target of [page.getByRole('button', { name: 'Xác nhận tham gia' }), page.getByRole('button', { name: 'Từ chối' }), page.getByRole('link', { name: 'Mở link họp' }), page.getByRole('link', { name: 'Thêm vào lịch' })]) {
    expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('button', { name: 'Xác nhận tham gia' }).click();
  await expect(page.getByText(/Bạn đã xác nhận tham gia/)).toBeVisible();
  await page.getByRole('button', { name: 'Từ chối' }).click();
  await expect(page.getByText(/Bạn đã từ chối/)).toBeVisible();
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
});

test('Lời mời hỏng: nói rõ và chỉ cách làm tiếp', async ({ page }) => {
  await open(page, '/loi-moi/sai', false);
  await expect(page.getByRole('heading', { level: 1, name: /Link này đã hết hạn hoặc không còn dùng được/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Quay lại trang chủ' })).toHaveAttribute('href', '/');
  await shot(page, '95-loi-moi-hong');
});
