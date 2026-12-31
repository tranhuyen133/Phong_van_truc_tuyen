import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { requiresProductionConfig } from '../config/env-check.js';
import type { RunResult } from '../runner/run-result.js';

/** Token tiêm phụ thuộc: e2e thay bằng bản giả theo kịch bản. */
export const CODE_RUNNER = Symbol('CODE_RUNNER');

export interface CodeRunner {
  /** Chạy code với từng input, trả kết quả theo đúng thứ tự. Lỗi máy chấm → ServiceUnavailableException. */
  run(language: string, code: string, inputs: string[]): Promise<RunResult[]>;
}

const BUSY = 'Máy chấm đang bận, bạn thử lại sau vài giây.';
const DOWN = 'Máy chấm tạm lỗi, bạn thử lại sau.';
/** Chờ runner tối đa: hàng đợi 20 giây + 20 test × (5 giây + khởi động container). */
const TIMEOUT_MS = 200_000;

/** Gọi tiến trình runner qua HTTP nội bộ (spec vong-code, cách B). Backend không có quyền Docker. */
export class HttpCodeRunner implements CodeRunner {
  private readonly log = new Logger('CodeRunner');

  constructor(
    private readonly baseUrl: string,
    private readonly secret: string,
  ) {}

  async run(language: string, code: string, inputs: string[]): Promise<RunResult[]> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/run`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-runner-key': this.secret },
        body: JSON.stringify({ language, code, inputs }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      this.log.error(`Không gọi được runner: ${e instanceof Error ? e.message : String(e)}`);
      throw new ServiceUnavailableException(DOWN);
    }
    if (res.status === 503) throw new ServiceUnavailableException(BUSY);
    if (!res.ok) {
      this.log.error(`Runner trả ${res.status}`);
      throw new ServiceUnavailableException(DOWN);
    }
    return ((await res.json()) as { results: RunResult[] }).results;
  }
}

/** Dev/test không cấu hình runner: không chạy code thật, mọi test báo lỗi kèm lời nhắc. */
export class FakeCodeRunner implements CodeRunner {
  async run(_language: string, _code: string, inputs: string[]): Promise<RunResult[]> {
    return inputs.map(() => ({
      status: 'RUNTIME_ERROR',
      stdout: '',
      stderr: 'Runner giả: chưa đặt RUNNER_SECRET nên code không được chạy (xem CLAUDE.md, mục Lệnh).',
      timeMs: 0,
      truncated: false,
    }));
  }
}

export function createCodeRunner(env: NodeJS.ProcessEnv): CodeRunner {
  const secret = env.RUNNER_SECRET?.trim();
  if (secret) return new HttpCodeRunner(env.RUNNER_URL?.trim() || `http://127.0.0.1:${env.RUNNER_PORT?.trim() || 4300}`, secret);
  if (requiresProductionConfig(env)) throw new Error('Thiếu RUNNER_SECRET: production phải chạy code qua runner.');
  return new FakeCodeRunner();
}
