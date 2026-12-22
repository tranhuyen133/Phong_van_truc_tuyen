import { expect, test, type Page } from '@playwright/test';

/** Trang giới thiệu và chính sách (specs/trang-gioi-thieu), chụp 1366px và 390px (e2e/anh/<project>/4x-*.png). */

const errors: string[] = [];
const apiCalls: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  apiCalls.length = 0;
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) apiCalls.push(r.url());
  });
});

test.afterEach(async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0;
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'không được cuộn ngang').toBeLessThanOrEqual(width);
  expect(errors, 'console không có lỗi').toEqual([]);
  expect(apiCalls, 'trang công khai không gọi API').toEqual([]);
});

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true });
}

test('Trang giới thiệu: chưa đăng nhập, nút đăng ký/đăng nhập, hỏi đáp, cuộn tới mục', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const header = page.getByRole('banner');
  const start = header.getByRole('link', { name: 'Bắt đầu miễn phí' });
  await expect(start).toHaveAttribute('href', '/dang-ky');
  // Nút trên thanh trên nằm một dòng (cao 40px); dưới 640px chỉ còn nút đăng ký.
  const box = await start.boundingBox();
  expect(box?.height).toBe(40);
  // Chữ không tràn ra ngoài nút (nút cao cố định nên phải đo bề ngang chữ).
  expect(await start.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  if ((page.viewportSize()?.width ?? 0) < 640) await expect(header.getByRole('link', { name: 'Đăng nhập' })).toBeHidden();

  const faq = page.getByRole('region', { name: 'Câu hỏi thường gặp' });
  await faq.getByText('Có mất phí không?').click();
  await expect(faq.getByText(/3 buổi mỗi ngày/)).toBeVisible();

  // Chật chỗ thì chữ xuống dòng chứ không cuộn ngang: logo không được cao hơn thanh trên (64px), liên kết phải nằm một dòng.
  const logo = await header.getByRole('link', { name: 'Luyện phỏng vấn với AI' }).boundingBox();
  expect(logo?.height, 'logo tràn khỏi thanh trên').toBeLessThanOrEqual(64);
  for (const link of await header.getByRole('navigation').getByRole('link').all()) {
    if (await link.isVisible()) expect((await link.boundingBox())?.height, 'liên kết bị xuống dòng').toBeLessThanOrEqual(24);
  }

  // 4 liên kết chỉ đủ chỗ từ 1280px; hẹp hơn thì chỉ có logo và nút.
  if ((page.viewportSize()?.width ?? 0) >= 1280) {
    await header.getByRole('link', { name: 'Cách hoạt động' }).click();
    await expect(page.getByRole('heading', { name: 'Cách hoạt động trong 3 bước' })).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await shot(page, '40-gioi-thieu');

  await page.getByRole('contentinfo').getByRole('link', { name: 'Chính sách dữ liệu cá nhân' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Chính sách dữ liệu cá nhân' })).toBeVisible();
  await expect(page.getByText(/180 ngày/).first()).toBeVisible();
  await shot(page, '41-chinh-sach');
});

test('Trang giới thiệu: đã đăng nhập thì nút "Vào trang chủ"', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
  await page.goto('/');
  const header = page.getByRole('banner');
  await expect(header.getByRole('link', { name: 'Vào trang chủ' })).toHaveAttribute('href', '/trang-chu');
  await expect(header.getByRole('link', { name: 'Đăng nhập' })).toHaveCount(0);
});

test('Ảnh xem trước khi chia sẻ link', async ({ page, request }) => {
  await page.goto('/');
  const og = await page.locator('meta[property="og:image"]').getAttribute('content');
  expect(og).toContain('opengraph-image');
  const res = await request.get(new URL(og!).pathname + new URL(og!).search);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('image/png');
});
