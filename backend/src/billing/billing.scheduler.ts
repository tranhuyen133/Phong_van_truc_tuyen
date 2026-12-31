import { Inject, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { msUntilNextVnTime } from '../common/vn-time.js';
import { nodeEnvOf } from '../config/env-check.js';
import { BillingService } from './billing.service.js';

export const BILLING_ENV = Symbol('BILLING_ENV');
/** Sau khởi động 90 giây (lệch với job xóa dữ liệu 60 giây), rồi hằng ngày 3h giờ VN. */
const STARTUP_DELAY_MS = 90_000;
const DAILY_HOUR_VN = 3;

/**
 * Hẹn giờ việc định kỳ của gói trả phí (đơn hết hạn, nhắc hết hạn Pro), cùng cách với RetentionScheduler: setTimeout tự viết,
 * không thêm thư viện; không chạy khi NODE_ENV=test (e2e gọi thẳng BillingService.housekeeping).
 */
@Injectable()
export class BillingScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(BillingScheduler.name);
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;
  private running = false;

  constructor(
    private readonly billing: BillingService,
    @Inject(BILLING_ENV) private readonly env: NodeJS.ProcessEnv,
  ) {}

  onApplicationBootstrap(): void {
    if (nodeEnvOf(this.env) === 'test') return;
    this.schedule(STARTUP_DELAY_MS);
  }

  onModuleDestroy(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(ms: number): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run().finally(() => this.schedule(msUntilNextVnTime(new Date(), DAILY_HOUR_VN)));
    }, ms);
    this.timer.unref();
  }

  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.billing.housekeeping(new Date());
    } catch (err) {
      this.log.error(`Việc định kỳ gói trả phí lỗi: ${err instanceof Error ? err.name : 'UnknownError'}`);
    } finally {
      this.running = false;
    }
  }
}
