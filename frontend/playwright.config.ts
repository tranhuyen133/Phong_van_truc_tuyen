import { defineConfig, devices } from '@playwright/test';

/** Test giao diện trên trình duyệt thật, API backend giả bằng page.route (specs/giao-dien-tai-khoan). */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  outputDir: './e2e/.ket-qua',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://localhost:3000' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: false } },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:3000/dang-nhap',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
