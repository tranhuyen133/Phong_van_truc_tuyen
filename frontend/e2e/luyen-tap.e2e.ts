import { expect, test, type Page, type Route } from '@playwright/test';

/**
 * Tính năng 1 (specs/buoi-luyen-chu): đi hết một buổi luyện dạng chữ trên trình duyệt thật,
 * chụp từng màn ở 1366px và 390px (e2e/anh/<project>/2x-*.png) để đặt cạnh ảnh Stitch.
 * Backend giả có trạng thái (đồng ý dữ liệu, hạn mức, các lượt hỏi) để luồng chạy như thật mà không gọi AI.
 * FR-07: tạo buổi không có câu hỏi; `/opening` và `/answers` trả SSE (hai mẩu `delta` rồi `done`); lượt CLOSING không tự
 * chấm, phòng luyện gọi `/end`.
 */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const TRACK = { id: 't-be', slug: 'backend', nameVi: 'Lập trình viên Backend', nameEn: 'Backend Developer' };
const TRACKS = [
  { ...TRACK, industry: 'it', levels: ['intern', 'fresher', 'junior'], codeRound: true, criteria: [] },
  {
    id: 't-fe',
    industry: 'it',
    slug: 'frontend',
    nameVi: 'Lập trình viên Frontend',
    nameEn: 'Frontend Developer',
    levels: ['intern', 'fresher', 'junior'],
    codeRound: true,
    criteria: [],
  },
];
const QUESTIONS = [
  'Chào bạn, mình bắt đầu nhé. Bạn giới thiệu ngắn về một dự án gần đây nhất và vai trò của bạn trong đó.',
  'Khi một API chạy chậm, bạn sẽ tìm nguyên nhân theo những bước nào?',
  'Bạn phân biệt khi nào dùng SQL và khi nào dùng NoSQL?',
];
const T0 = '2026-12-12T03:00:00.000Z';

interface Turn {
  seq: number;
  speaker: 'AI' | 'USER';
  kind: 'QUESTION' | 'FOLLOW_UP' | 'ANSWER' | 'CLOSING';
  questionIndex: number;
  text: string;
  createdAt: string;
}

function backend(opts: { closingUngraded?: boolean } = {}) {
  const s = {
    consent: false,
    used: 0,
    status: 'IN_PROGRESS' as 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED',
    q: 1,
    followUps: 0,
    turns: [] as Turn[],
    main: 3,
  };
  const add = (speaker: Turn['speaker'], kind: Turn['kind'], text: string) =>
    s.turns.push({ seq: s.turns.length + 1, speaker, kind, questionIndex: s.q, text, createdAt: T0 });
  const detail = () => ({
    id: 's1',
    track: TRACK,
    level: 'fresher',
    language: 'vi',
    mainQuestionCount: s.main,
    hasJd: true,
    status: s.status,
    currentQuestion: s.q,
    startedAt: T0,
    endedAt: s.status === 'IN_PROGRESS' ? null : T0,
    turns: s.turns,
  });
  if (opts.closingUngraded) {
    s.consent = true;
    s.used = 1;
    add('AI', 'QUESTION', QUESTIONS[0]);
    add('USER', 'ANSWER', 'Mình làm API đặt hàng.');
    add('AI', 'CLOSING', 'Cảm ơn bạn, buổi luyện kết thúc tại đây.');
  }
  /** SSE giả: chờ chút (thấy "AI đang suy nghĩ"), hai mẩu delta rồi done. */
  const sse = async (route: Route, turn: Turn) => {
    await new Promise((r) => setTimeout(r, 300));
    const half = Math.ceil(turn.text.length / 2);
    const done = { turnId: `t${turn.seq}`, kind: turn.kind, questionIndex: turn.questionIndex, sessionStatus: s.status, text: turn.text };
    return route.fulfill({
      status: 200,
      contentType: 'text/event-stream; charset=utf-8',
      body:
        `event: delta\ndata: ${JSON.stringify({ text: turn.text.slice(0, half) })}\n\n` +
        `event: delta\ndata: ${JSON.stringify({ text: turn.text.slice(half) })}\n\n` +
        `event: done\ndata: ${JSON.stringify(done)}\n\n`,
    });
  };
  const summary = () => ({
    id: 's1',
    trackName: TRACK.nameVi,
    level: 'fresher',
    language: 'vi',
    mainQuestionCount: s.main,
    status: s.status,
    startedAt: T0,
    endedAt: null,
    averageScore: s.status === 'COMPLETED' ? 2.5 : null,
  });
  const feedback = () => ({
    sessionId: 's1',
    mode: 'VERBAL',
    submission: null,
    problemTitle: null,
    referenceSolution: null,
    durationSec: 1574,
    turns: s.turns.map((t, i) => ({ ...t, offsetSec: 5 + i * 95 })),
    trackName: TRACK.nameVi,
    level: 'fresher',
    averageScore: 2.5,
    createdAt: T0,
    ratings: [
      ['problem_solving', 'Giải quyết vấn đề', 3, 'Bạn chia việc tìm nguyên nhân thành bước rõ ràng: đo, khoanh vùng, sửa.', 'đo thời gian từng bước bằng log'],
      ['fundamentals', 'Kiến thức nền tảng', 2, 'Hiểu index nhưng chưa nói được khi nào index làm chậm ghi.', 'thêm index là nhanh'],
      ['communication', 'Giao tiếp', 3, 'Trả lời có mở đầu và kết luận, dễ theo dõi.', ''],
      ['experience_depth', 'Độ sâu kinh nghiệm', 2, 'Ví dụ dự án còn chung chung, thiếu số liệu trước/sau.', 'mình làm phần backend'],
    ].map(([criterionKey, name, score, reason, evidence]) => ({
      criterionKey,
      name,
      description: '',
      score,
      reason,
      evidence,
      turnSeq: criterionKey === 'experience_depth' ? 2 : null,
    })),
    strengths: ['Trình bày có cấu trúc', 'Biết đo trước khi sửa'],
    improvements: [
      'Kể dự án theo khung Tình huống – Việc làm – Kết quả, kèm một con số cụ thể.',
      'Ôn lại chi phí của index khi ghi dữ liệu và cách đọc EXPLAIN.',
      'Khi chưa chắc, nói rõ giả định thay vì trả lời chung chung.',
    ],
  });

  return async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const m = req.method();

    if (path === '/auth/me') return json(200, USER);
    if (path === '/tracks') return json(200, TRACKS);
    if (path === '/me/practice-quota') return json(200, { limit: 3, usedToday: s.used, remaining: 3 - s.used });
    if (path === '/me/consent') {
      s.consent = true;
      return json(200, { dataConsentAt: T0 });
    }
    if (path === '/practice-sessions' && m === 'GET') return json(200, s.used ? [summary()] : []);
    if (path === '/practice-sessions' && m === 'POST') {
      if (!s.consent) return json(403, { statusCode: 403, message: 'Bạn cần đồng ý xử lý dữ liệu trước khi luyện.' });
      s.main = (req.postDataJSON() as { mainQuestionCount: number }).mainQuestionCount;
      s.used += 1;
      return json(201, detail());
    }
    if (path === '/practice-sessions/s1/opening') {
      if (s.turns.length > 0) return json(409, { statusCode: 409, message: 'Buổi đã có câu hỏi đầu.' });
      add('AI', 'QUESTION', QUESTIONS[0]);
      return sse(route, s.turns[s.turns.length - 1]);
    }
    if (path === '/practice-sessions/s1') return json(200, detail());
    if (path === '/practice-sessions/s1/answers') {
      const { text } = req.postDataJSON() as { text: string };
      add('USER', 'ANSWER', text);
      // Trả lời ngắn lần đầu thì hỏi tiếp, như AI giả của backend.
      if (text.length < 80 && s.followUps === 0) {
        s.followUps = 1;
        add('AI', 'FOLLOW_UP', 'Bạn nói cụ thể hơn được không? Cho mình một ví dụ có số liệu.');
      } else if (s.q < s.main) {
        s.q += 1;
        s.followUps = 0;
        add('AI', 'QUESTION', QUESTIONS[(s.q - 1) % QUESTIONS.length]);
      } else {
        add('AI', 'CLOSING', 'Cảm ơn bạn, buổi luyện kết thúc tại đây.');
      }
      return sse(route, s.turns[s.turns.length - 1]);
    }
    if (path === '/practice-sessions/s1/end') {
      s.status = 'COMPLETED';
      return json(201, detail());
    }
    if (path === '/practice-sessions/s1/feedback') return json(200, feedback());
    if (path === '/practice-sessions/s1/retry') {
      s.used += 1;
      return json(201, { ...detail(), id: 's2' });
    }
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

test('Đi hết một buổi luyện: trang chủ → thiết lập → đồng ý → chat → nhận xét → danh sách', async ({ page }) => {
  await page.goto('/trang-chu');
  await expect(page.getByRole('heading', { name: /Chào Lan/ })).toBeVisible();
  await expect(page.getByText('Còn 3/3 buổi hôm nay')).toBeVisible();
  await shot(page, '20-trang-chu-trong');

  await page.getByRole('link', { name: 'Bắt đầu buổi luyện mới' }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/thiet-lap$/);
  await page.getByRole('radio', { name: /Fresher/ }).check();
  await page.getByRole('radio', { name: '15 phút' }).check();
  await page.getByLabel(/Mô tả công việc/).fill('Tuyển Backend Fresher: Node.js, PostgreSQL, REST API, viết test.');
  await shot(page, '21-thiet-lap');

  await page.getByRole('button', { name: 'Bắt đầu luyện' }).click();
  const consent = page.getByRole('dialog', { name: 'Đồng ý xử lý dữ liệu' });
  await expect(consent).toContainText('180 ngày');
  await shot(page, '22-thiet-lap-hop-dong-y');
  await consent.getByRole('button', { name: 'Đồng ý và bắt đầu' }).click();

  await expect(page).toHaveURL(/\/luyen-tap\/s1$/);
  await expect(page.getByText('Câu 1/3')).toBeVisible();
  const box = page.getByLabel('Câu trả lời của bạn');

  await box.fill('Mình làm phần backend.');
  await page.getByRole('button', { name: 'Gửi' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'AI đang suy nghĩ' })).toBeVisible();
  await expect(page.getByText('Hỏi tiếp', { exact: true })).toBeVisible();

  await box.fill(
    'Mình làm API đặt hàng bằng NestJS, thêm Redis cache cho danh sách sản phẩm nên thời gian phản hồi giảm từ 800ms xuống 120ms.',
  );
  await box.press('Control+Enter');
  await expect(page.getByText('Câu 2/3')).toBeVisible();
  // Tin nhắn mới nhất không bị ô nhập dính đáy che.
  const last = page.getByText(QUESTIONS[1]);
  const lastBox = await last.boundingBox();
  const formBox = await page.locator('form').filter({ has: box }).boundingBox();
  expect(lastBox && formBox && lastBox.y + lastBox.height).toBeLessThanOrEqual(formBox?.y ?? 0);
  await shot(page, '23-phong-luyen');

  await page.getByRole('button', { name: 'Kết thúc buổi' }).click();
  await expect(page.getByRole('dialog', { name: 'Kết thúc buổi luyện?' })).toBeVisible();
  await shot(page, '24-phong-luyen-hop-ket-thuc');
  await page.getByRole('button', { name: 'Kết thúc và chấm điểm' }).click();

  await expect(page).toHaveURL(/\/luyen-tap\/s1\/nhan-xet$/);
  await expect(page.getByText('2,5')).toBeVisible();
  const criteria = page.getByRole('article');
  await expect(criteria).toHaveCount(4);
  // Thứ tự tiêu chí theo cấu hình, không theo ABC.
  await expect(criteria.first()).toContainText('Giải quyết vấn đề');
  await expect(page.getByRole('list', { name: 'Việc cần cải thiện' }).getByRole('listitem')).toHaveCount(3);
  await shot(page, '25-nhan-xet');

  // Mốc giờ ở tiêu chí đưa tới đúng lượt trong hội thoại.
  await page.getByRole('button', { name: 'Xem đoạn hội thoại lúc 01:40' }).click();
  const turn = page.getByRole('region', { name: 'Xem lại hội thoại' }).getByRole('listitem').nth(1);
  await expect(turn).toBeFocused();
  await expect(turn).toBeInViewport();
  await page.getByRole('button', { name: 'Luyện lại buổi này' }).click();
  await expect(page.getByRole('dialog', { name: 'Luyện lại buổi này?' })).toContainText('một lượt');
  await page.getByRole('button', { name: 'Để sau' }).click();

  await page.getByRole('link', { name: 'Về danh sách buổi' }).click();
  await expect(page).toHaveURL(/\/luyen-tap$/);
  await expect(page.getByText('Đã chấm')).toBeVisible();
  await shot(page, '26-danh-sach');

  // Không bấm: trên mobile nút công cụ dev của Next (chỉ có khi `pnpm dev`) đè lên mục này ở thanh menu dưới.
  await expect(page.getByRole('link', { name: 'Trang chủ' }).first()).toHaveAttribute('href', '/trang-chu');
  await page.goto('/trang-chu');
  await expect(page.getByText('Còn 2/3 buổi hôm nay')).toBeVisible();
  await expect(page.getByRole('listitem')).toContainText([/Lập trình viên Backend/]);
  await shot(page, '27-trang-chu-co-buoi');
});

test('Danh sách trống có lời mời bắt đầu', async ({ page }) => {
  await page.goto('/luyen-tap');
  await expect(page.getByText(/Bạn chưa có buổi luyện nào/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Bắt đầu buổi đầu tiên' })).toHaveAttribute('href', '/luyen-tap/thiet-lap');
});

test('Email chưa xác minh: trang chủ có dải nhắc; bắt đầu buổi thì báo cần xác minh, gửi lại được', async ({ page }) => {
  // Route đăng ký sau được ưu tiên hơn route chung trong beforeEach.
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...USER, emailVerified: false }) }),
  );
  await page.route('**/api/practice-sessions', (route) =>
    route.request().method() === 'POST'
      ? route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 403, code: 'EMAIL_NOT_VERIFIED', message: 'Bạn cần xác minh email trước khi bắt đầu buổi luyện.' }),
        })
      : route.fallback(),
  );
  let resent = 0;
  await page.route('**/api/auth/resend-verification', (route) => {
    resent += 1;
    return route.fulfill({ status: 204, body: '' });
  });

  await page.goto('/trang-chu');
  const banner = page.getByRole('region', { name: 'Xác minh email' });
  await expect(banner).toContainText(USER.email);
  await shot(page, '28-trang-chu-chua-xac-minh');

  await page.goto('/luyen-tap/thiet-lap');
  await page.getByRole('button', { name: 'Bắt đầu luyện' }).click();
  const notice = page.getByRole('alert').filter({ hasText: 'Xác minh email để bắt đầu' });
  await expect(notice).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await notice.getByRole('button', { name: 'Gửi lại email xác minh' }).click();
  await expect(notice.getByRole('status')).toContainText('Đã gửi lại email xác minh');
  expect(resent).toBe(1);
  await shot(page, '29-thiet-lap-chua-xac-minh');
});

test('FR-07: mở lại trang khi lượt cuối là CLOSING mà buổi chưa chấm → tự chấm rồi sang trang nhận xét', async ({ page }) => {
  await page.route('**/api/**', backend({ closingUngraded: true }));
  await page.goto('/luyen-tap/s1');
  await expect(page).toHaveURL(/\/luyen-tap\/s1\/nhan-xet$/);
  await expect(page.getByText('2,5')).toBeVisible();
});

test('FR-44: mất mạng ở phòng luyện → dải báo; có mạng lại → ẩn; chữ đang gõ còn sau khi tải lại trang', async ({ page, context }) => {
  await page.goto('/luyen-tap/s1');
  const box = page.getByLabel('Câu trả lời của bạn');
  await expect(page.getByText(QUESTIONS[0])).toBeVisible();
  await box.fill('Mình đang trả lời dở thì rớt mạng');

  await context.setOffline(true);
  await expect(page.getByText(/Mất kết nối/)).toBeVisible();
  await shot(page, '29-phong-luyen-mat-mang');
  await context.setOffline(false);
  await expect(page.getByText(/Mất kết nối/)).toBeHidden();

  await page.reload();
  await expect(page.getByLabel('Câu trả lời của bạn')).toHaveValue('Mình đang trả lời dở thì rớt mạng');
});

test('Hết lượt (màn 47, khối 6): hộp thoại có huy hiệu, số buổi Pro lấy từ bảng gói', async ({ page }) => {
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await page.route('**/api/billing/me', (r) => r.fulfill(json({ plan: 'FREE', proUntil: null, orders: [] })));
  await page.route('**/api/billing/plans', (r) => r.fulfill(json({ purchasable: true, plans: [{ code: 'PRO_30', name: 'Pro', priceVnd: 99000, days: 30, dailyLimit: 10, cvAiDaily: 10, cvRewriteDaily: 50 }] })));
  await page.route('**/api/practice-sessions', (r) =>
    r.request().method() === 'POST' ? r.fulfill(json({ statusCode: 429, message: 'Bạn đã dùng hết 3 buổi hôm nay' }, 429)) : r.fallback(),
  );
  await page.goto('/luyen-tap/thiet-lap');
  await page.getByRole('button', { name: 'Bắt đầu luyện' }).click();
  const dialog = page.getByRole('dialog', { name: /Bạn đã dùng hết \d+ buổi hôm nay/ });
  await expect(dialog.getByText(/luyện tới 10 buổi mỗi ngày/)).toBeVisible();
  await shot(page, '29b-het-luot');
});
