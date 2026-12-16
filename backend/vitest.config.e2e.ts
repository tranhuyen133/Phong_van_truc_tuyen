import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // R2 (specs/chuan-bi-ra-mat): dựng DB `<tên>_test` (tạo, migrate, seed) rồi trỏ mọi worker vào đó; không chạy trên DB dev.
    globalSetup: ['./test/setup-db-e2e.ts'],
    // Giới hạn tần suất theo IP nới rộng cho e2e (mọi request từ 127.0.0.1); gioi-han.e2e-spec.ts tự đặt mức thấp.
    // ADMIN_ALERT_EMAIL để trống: e2e không gửi cảnh báo chi phí cho tháng thật (file FR-23 tự cấu hình người nhận).
    env: { JWT_SECRET: 'e2e-test-secret', AUTH_RATE_LIMIT: '1000', ADMIN_ALERT_EMAIL: '' },
  },
});
