import { expect, test, type Page, type Route } from '@playwright/test';

/** specs/trang-thai-va-thong-bao, giai đoạn 2: Lịch hôm nay (màn 49) và chuông của phỏng vấn viên. API giả, đồng hồ đứng ở 10:15. */
const NOW = new Date('2027-01-05T10:15:00+07:00');
const at = (time: string) => new Date(`2027-01-05T${time}:00+07:00`).toISOString();
const interview = (id: string, candidateName: string, time: string, durationMin: number, position: string, title: string, questionCount: number) => ({
  id, candidateName, startsAt: at(time), durationMin, position, title, questionCount, status: 'SCHEDULED', meetingUrl: `https://meet.example.vn/${id}`, inviteState: 'ACCEPTED', participants: [],
});
const DAY = [
  interview('b1', 'Nguyễn Lan', '10:00', 45, 'Backend Developer', 'Viết code', 2),
  interview('b2', 'Trần Minh', '14:00', 60, 'Frontend Engineer', 'Vòng 2: thiết kế hệ thống', 3),
  interview('b3', 'Phạm Quốc Huy', '16:30', 45, 'Fullstack Developer', 'Vòng văn hóa', 0),
];
const notice = (id: string, type: string, b: (typeof DAY)[number], minutesAgo: number, read = false) => ({
  id, type, targetId: b.id, readAt: read ? NOW.toISOString() : null, createdAt: new Date(NOW.getTime() - minutesAgo * 60_000).toISOString(),
  interview: { candidateName: b.candidateName, title: b.title, startsAt: b.startsAt },
});
const NOTICES = [
  notice('n1', 'INTERVIEW_SOON', DAY[0], 28),
  notice('n2', 'INVITE_ACCEPTED', DAY[1], 60),
  notice('n3', 'INTERVIEW_ASSIGNED', DAY[1], 180),
  notice('n4', 'INVITE_DECLINED', DAY[2], 300, true),
];
const errors: string[] = [];

async function open(page: Page, url: string, day = DAY, candidates = 3) {
  errors.length = 0;
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(NOW);
  await page.route('**/api/**', async (route: Route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/api/, '');
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (path === '/auth/me') return json({ id: 'u1', email: 'minh@congtydemo.vn', name: 'Trần Minh', role: 'INTERVIEWER', emailVerified: true });
    if (path === '/interviewer/interviews') return json(day);
    if (path === '/interviewer/candidates') return json({ items: [], total: candidates, positions: [] });
    if (path === '/notifications/unread-count') return json({ count: 3 });
    if (path === '/notifications') return json({ items: NOTICES, unreadCount: 3 });
    return json({ statusCode: 404, message: 'Not Found' }, 404);
  });
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
  await page.goto(url);
}

test.afterEach(async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0;
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'không được cuộn ngang').toBeLessThanOrEqual(width);
  expect(errors, 'console không có lỗi').toEqual([]);
});

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true });
}

test('Lịch hôm nay: ba buổi, buổi đang diễn ra có "Vào phòng"', async ({ page }) => {
  await open(page, '/phong-van/lich');
  const cards = page.getByRole('list', { name: 'Buổi phỏng vấn hôm nay' }).getByRole('listitem');
  await expect(cards).toHaveCount(3);
  await expect(page.getByText('Thứ Ba, 05/01/2027')).toBeVisible();
  await expect(cards.nth(0)).toContainText('Đang diễn ra');
  await expect(cards.nth(0).getByRole('link', { name: /Vào phòng/ })).toHaveAttribute('href', 'https://meet.example.vn/b1');
  await expect(cards.nth(1)).toContainText('Sắp tới');
  await expect(cards.nth(2)).toContainText('Chiều nay');
  await expect(page.getByRole('link', { name: 'Lịch', exact: false }).filter({ visible: true }).first()).toHaveAttribute('aria-current', 'page');
  await shot(page, '65-lich-hom-nay');
});

test('Lịch trống: ngày không có buổi, và lần đầu chưa có gì', async ({ page }) => {
  await open(page, '/phong-van/lich', []);
  await expect(page.getByText('Hôm nay bạn không có buổi nào')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Tạo buổi phỏng vấn' })).toHaveAttribute('href', '/phong-van/buoi/moi');
  await shot(page, '65b-lich-trong');
  await page.unrouteAll();
  await open(page, '/phong-van/lich', [], 0);
  await expect(page.getByText('Chưa có buổi phỏng vấn nào. Tạo buổi đầu tiên nhé')).toBeVisible();
  await shot(page, '65c-lich-lan-dau');
});

test('Chuông của phỏng vấn viên: bốn loại thông báo, có tên ứng viên và giờ', async ({ page }) => {
  await open(page, '/phong-van/lich');
  await page.getByRole('link', { name: 'Thông báo, 3 chưa đọc' }).click();
  const list = page.getByRole('list', { name: 'Danh sách thông báo' });
  await expect(list.getByRole('listitem')).toHaveCount(4);
  await expect(list).toContainText('Buổi phỏng vấn Nguyễn Lan bắt đầu lúc 10:00 ngày 05/01/2027.');
  await expect(list).toContainText('Trần Minh đã xác nhận tham gia buổi "Vòng 2: thiết kế hệ thống".');
  await expect(list).toContainText('Phạm Quốc Huy đã từ chối buổi "Vòng văn hóa".');
  await shot(page, '64c-thong-bao-phong-van-vien');
});
