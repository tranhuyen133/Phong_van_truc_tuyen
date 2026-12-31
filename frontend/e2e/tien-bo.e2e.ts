import { expect, test, type Page } from '@playwright/test';

/**
 * Tính năng 3 (specs/tien-bo): trang Tiến bộ và thẻ Tiến bộ ở trang chủ, chụp 1366px và 390px (e2e/anh/<project>/3x-*.png).
 * Backend giả: 8 buổi Backend đã chấm + 1 buổi Frontend, lịch 140 ngày có chuỗi 5 ngày.
 */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const CRITERIA = [
  { key: 'problem_solving', name: 'Giải quyết vấn đề' },
  { key: 'fundamentals', name: 'Kiến thức nền tảng' },
  { key: 'communication', name: 'Giao tiếp' },
  { key: 'experience_depth', name: 'Độ sâu kinh nghiệm' },
];
const SCORES: [number, number, number, number][] = [
  [2, 2, 2, 1],
  [2, 2, 3, 1],
  [3, 2, 2, 2],
  [3, 2, 3, 2],
  [3, 3, 3, 2],
  [3, 2, 3, 2],
  [4, 3, 3, 2],
  [4, 3, 3, 3],
];
const DATES = ['2026-11-18', '2026-11-22', '2026-11-26', '2026-11-30', '2026-12-03', '2026-12-06', '2026-12-09', '2026-12-11'];
const TRACKS = {
  be: { id: 't-be', slug: 'backend', nameVi: 'Lập trình viên Backend', nameEn: 'Backend Developer' },
  fe: { id: 't-fe', slug: 'frontend', nameVi: 'Lập trình viên Frontend', nameEn: 'Frontend Developer' },
};

function progress(trackId: string | null, limit: number, empty: boolean) {
  if (empty) {
    return {
      track: null,
      practicedTracks: [],
      criteria: [],
      points: [],
      summary: {
        latestAverage: null,
        firstAverage: null,
        perCriterion: [],
        strongest: null,
        weakest: null,
        latestStrengths: [],
        latestImprovements: [],
      },
    };
  }
  const fe = trackId === 't-fe';
  const rows = fe ? [[3, 2, 3, 2] as const] : SCORES.slice(-limit);
  const dates = fe ? ['2026-12-10'] : DATES.slice(-limit);
  const points = rows.map((s, i) => ({
    sessionId: `${fe ? 'f' : 'b'}${i}`,
    date: dates[i],
    level: 'fresher',
    averageScore: Math.round((s.reduce((a, b) => a + b, 0) / 4) * 10) / 10,
    durationSec: i === 2 ? 7200 : 1500 + i * 60,
    scores: Object.fromEntries(CRITERIA.map((c, k) => [c.key, s[k]])),
  }));
  const first = points[0];
  const last = points[points.length - 1];
  return {
    track: fe ? TRACKS.fe : TRACKS.be,
    practicedTracks: [
      { ...TRACKS.be, sessions: 8 },
      { ...TRACKS.fe, sessions: 1 },
    ],
    criteria: CRITERIA,
    points,
    summary: {
      latestAverage: last.averageScore,
      firstAverage: first.averageScore,
      perCriterion: CRITERIA.map((c) => ({
        key: c.key,
        latest: last.scores[c.key],
        change: (last.scores[c.key] as number) - (first.scores[c.key] as number),
      })),
      strongest: 'problem_solving',
      weakest: 'experience_depth',
      latestStrengths: ['Chia bài toán thành bước rõ ràng trước khi trả lời', 'Biết đo trước khi tối ưu'],
      latestImprovements: [
        'Kể dự án theo khung Tình huống – Việc làm – Kết quả, kèm một con số cụ thể.',
        'Ôn lại chi phí của index khi ghi dữ liệu và cách đọc EXPLAIN.',
        'Khi chưa chắc, nói rõ giả định thay vì trả lời chung chung.',
      ],
    },
  };
}

function activity() {
  const days = [];
  const end = Date.parse('2026-12-12T00:00:00Z');
  for (let i = 139; i >= 0; i--) {
    // Rải buổi luyện: chuỗi 5 ngày gần nhất + vài ngày rải rác.
    const count = i >= 1 && i <= 5 ? 1 : i % 9 === 0 ? 2 : i % 4 === 0 ? 1 : 0;
    days.push({ date: new Date(end - i * 86_400_000).toISOString().slice(0, 10), count });
  }
  return { days, totalSessions: days.reduce((n, d) => n + d.count, 0), currentStreak: 5, longestStreak: 5 };
}

async function mockApi(page: Page, opts: { empty?: boolean } = {}) {
  await page.route('**/api/**', (route) => {
    const url = new URL(route.request().url());
    const json = (body: unknown) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    const path = url.pathname.replace(/^\/api/, '');
    if (path === '/auth/me') return json(USER);
    if (path === '/progress') {
      return json(progress(url.searchParams.get('trackId'), Number(url.searchParams.get('limit') ?? 8), !!opts.empty));
    }
    if (path === '/progress/activity') return json(opts.empty ? { ...activity(), days: [], totalSessions: 0 } : activity());
    if (path === '/me/practice-quota') return json({ limit: 3, usedToday: 1, remaining: 2 });
    if (path === '/practice-sessions') return json([]);
    if (path === '/resumes') {
      return json([{ id: 'r1', title: 'CV Backend', confirmedAt: '2026-12-10T03:00:00.000Z', createdAt: '2026-12-10T02:00:00.000Z', updatedAt: '2026-12-10T03:00:00.000Z' }]);
    }
    if (path === '/resumes/r1/reviews') {
      const item = { category: 'VAGUE', quote: 'q', problem: 'p', suggestion: 's' };
      return json({ items: [{ id: 'v1', jdText: null, createdAt: '2026-12-11T03:00:00.000Z', items: [item, item, item] }], quota: { limit: 5, usedToday: 0, remaining: 5 } });
    }
    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"statusCode":404}' });
  });
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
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

test('Tiến bộ: biểu đồ, lịch nhiệt, mạnh/yếu, lịch sử; đổi vị trí và số buổi', async ({ page }) => {
  await mockApi(page);
  await page.goto('/tien-bo');
  await expect(page.getByRole('heading', { level: 1, name: 'Tiến bộ luyện tập' })).toBeVisible();
  const chart = page.getByRole('img', { name: /Điểm từng tiêu chí theo buổi/ });
  await expect(chart).toBeVisible();
  // Biểu đồ vẽ theo bề ngang thật: không tràn khung.
  const box = await chart.boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await expect(page.getByRole('img', { name: /Các ngày đã luyện/ }).locator('[data-day]')).toHaveCount(140);
  await expect(page.getByText(/Chuỗi hiện tại 5 ngày/)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Lịch sử buổi luyện' }).getByRole('listitem')).toHaveCount(8);
  await expect(page.getByText('> 90 phút')).toBeVisible();

  // Rê chuột vào điểm cuối của tiêu chí đầu: hiện chú thích.
  await page.getByTestId('diem-problem_solving-7').hover();
  await expect(page.getByRole('tooltip')).toContainText('11/12 · Giải quyết vấn đề: 4');
  // Chú thích nằm trong khung biểu đồ (điểm cuối sát mép phải).
  const tip = await page.getByRole('tooltip').boundingBox();
  const chartBox = await chart.boundingBox();
  expect((tip?.x ?? 0) + (tip?.width ?? 0)).toBeLessThanOrEqual((chartBox?.x ?? 0) + (chartBox?.width ?? 0) + 1);
  // Nhãn ngày trục ngang không đè lên nhau.
  const labels = await chart.locator('text[text-anchor="middle"]').evaluateAll((els) =>
    els
      .map((e) => e.getBoundingClientRect())
      .map((r) => [r.left, r.right] as const)
      .sort((a, b) => a[0] - b[0]),
  );
  expect(labels.length).toBeGreaterThan(1);
  labels.slice(1).forEach(([left], i) => expect(left).toBeGreaterThanOrEqual(labels[i][1]));
  await shot(page, '30-tien-bo');

  await page.getByRole('button', { name: 'Xem 30 buổi' }).click();
  await expect(page.getByRole('button', { name: 'Xem 8 buổi' })).toBeVisible();

  await page.getByRole('radio', { name: 'Lập trình viên Frontend' }).click();
  await expect(page.getByText(/cần ít nhất 2 buổi/)).toBeVisible();
  await shot(page, '31-tien-bo-mot-buoi');

  await page.getByRole('radio', { name: 'Viết code' }).click();
  await expect(page.getByRole('region', { name: 'Lịch sử buổi luyện' }).getByRole('listitem').first()).toContainText('Viết code');
  await page.getByRole('radio', { name: 'Thiết kế hệ thống' }).click();
  await expect(page.getByText(/Bạn chưa có buổi thiết kế hệ thống nào được chấm/)).toBeVisible();
});

test('Tiến bộ: chưa có buổi chấm', async ({ page }) => {
  await mockApi(page, { empty: true });
  await page.goto('/tien-bo');
  await expect(page.getByText(/Bạn chưa có buổi hỏi đáp nào được chấm/)).toBeVisible();
  await shot(page, '32-tien-bo-trong');
});

test('Trang chủ có thẻ Tiến bộ', async ({ page }) => {
  await mockApi(page);
  await page.goto('/trang-chu');
  const card = page.getByRole('region', { name: /Tiến bộ 8 buổi gần nhất/ });
  await expect(card).toBeVisible();
  await expect(card.getByRole('link', { name: 'Xem tiến bộ' })).toHaveAttribute('href', '/tien-bo');
  await expect(page.getByRole('region', { name: 'CV của tôi' })).toContainText('3 góp ý');
  await expect(page.getByRole('region', { name: 'Gợi ý cho bạn' })).toContainText('Độ sâu kinh nghiệm');
  await shot(page, '33-trang-chu-tien-bo');
});
