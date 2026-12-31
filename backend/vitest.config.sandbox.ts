import { defineConfig } from 'vitest/config';

/** Test sandbox chạy thật trên Docker (spec vong-code). Cần Docker và image `scripts/dung-sandbox.sh`. */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.sandbox-spec.ts'],
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
