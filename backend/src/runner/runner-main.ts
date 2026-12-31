import { dockerExecutor } from './docker-executor.js';
import { RunQueue } from './run-queue.js';
import { createRunnerServer } from './runner-server.js';

/**
 * Tiến trình runner (spec vong-code): tiến trình duy nhất được gọi Docker. Chỉ nghe trên 127.0.0.1.
 * Biến môi trường: RUNNER_SECRET (bắt buộc, ≥ 16 ký tự, backend dùng cùng giá trị), RUNNER_PORT (mặc định 4300).
 */
const secret = process.env.RUNNER_SECRET ?? '';
if (secret.length < 16) {
  console.error('[runner] Thiếu RUNNER_SECRET (ít nhất 16 ký tự).');
  process.exit(1);
}
const port = Number(process.env.RUNNER_PORT ?? 4300);

const server = createRunnerServer({ secret, executor: dockerExecutor, queue: new RunQueue(2, 20_000) });
server.listen(port, '127.0.0.1', () => console.log(`[runner] Đang nghe 127.0.0.1:${port}`));

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => server.close(() => process.exit(0)));
}
