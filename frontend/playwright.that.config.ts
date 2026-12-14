import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright với backend THẬT (NestJS + Postgres), khác `playwright.config.ts` (backend giả bằng page.route).
 * Chạy: `pnpm --filter frontend test:e2e:that` (cần Postgres đã migrate + seed, như e2e backend).
 *
 * Cổng riêng (backend 4100, frontend 3100) để không đụng `pnpm dev:be`/`pnpm dev:fe` đang chạy ở 4000/3000.
 * Backend build ra `dist-e2e/` (không ghi đè `dist/` của tiến trình đang chạy), đọc `.env` nếu có (máy dev), rồi các biến
 * dưới đây đè lên (biến môi trường thắng file với `--env-file`):
 * - AI_API_KEY rỗng → AI giả (FakeAiProvider), không tốn tiền; SMTP_HOST rỗng → email chỉ in ra log.
 * - JWT_SECRET riêng cho lần chạy test; AUTH_RATE_LIMIT nới rộng như e2e backend.
 */
const BACKEND_PORT = 4100;
const FRONTEND_PORT = 3100;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.that.ts',
  outputDir: './e2e/.ket-qua-that',
  // Một luồng dữ liệu thật: chạy tuần tự, một trình duyệt (luồng chính, không chụp ảnh so thiết kế).
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  timeout: 90_000,
  use: { baseURL: `http://localhost:${FRONTEND_PORT}` },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } } }],
  webServer: [
    {
      command: 'pnpm exec tsc -p tsconfig.build.json --outDir dist-e2e && node --env-file-if-exists=.env dist-e2e/main.js',
      cwd: '../backend',
      url: `http://localhost:${BACKEND_PORT}/health`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: {
        PORT: String(BACKEND_PORT),
        NODE_ENV: 'development',
        AI_API_KEY: '',
        SMTP_HOST: '',
        APP_URL: `http://localhost:${FRONTEND_PORT}`,
        JWT_SECRET: 'playwright-that-secret',
        AUTH_RATE_LIMIT: '1000',
        ADMIN_ALERT_EMAIL: '',
        OBSERVE_APP_KEY: '',
        OBSERVE_APP_SECRET: '',
      },
    },
    {
      command: `pnpm exec next dev --port ${FRONTEND_PORT}`,
      url: `http://localhost:${FRONTEND_PORT}/dang-nhap`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${BACKEND_PORT}` },
    },
  ],
});
