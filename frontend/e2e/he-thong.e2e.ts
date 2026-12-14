import { expect, test } from '@playwright/test';

/** specs/trang-loi: trang 404 (màn 47, khối 1). Chụp 1366px và 390px (e2e/anh/<project>/50-*.png) để so với ảnh Stitch. */
test('Đường dẫn không tồn tại: HTTP 404, tiêu đề, nút về trang chủ, không cuộn ngang', async ({ page }) => {
  const res = await page.goto('/duong-dan-khong-ton-tai');
  expect(res?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeVisible();
  await expect(page.getByText('404', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /Về trang chủ/ })).toHaveAttribute('href', '/');
  const width = page.viewportSize()?.width ?? 0;
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/50-trang-404.png`, fullPage: true });

  await page.getByRole('link', { name: /Về trang chủ/ }).click();
  await expect(page).toHaveURL(/\/$/);
});
