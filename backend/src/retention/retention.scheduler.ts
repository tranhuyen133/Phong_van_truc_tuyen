import { Inject, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { msUntilNextVnTime } from '../common/vn-time.js';
import { nodeEnvOf } from '../config/env-check.js';
import { RetentionService } from './retention.service.js';

/** Token cho biến môi trường của bộ hẹn giờ (test truyền env riêng thay cho process.env). */
export const RETENTION_ENV = Symbol('RETENTION_ENV');
/** Lần chạy sau khởi động (đã chốt 1): đợi 60 giây, không làm chậm listen. */
export const STARTUP_DELAY_MS = 60_000;
/** Giờ chạy hằng ngày theo giờ VN (đã chốt 9). */
export const DAILY_HOUR_VN = 3;

/**
 * Hẹn giờ cho RetentionService (cách b: setTimeout tự viết, không thêm thư viện; spec don-dep-huong-cu mục 5.3).
 * Không tự chạy khi NODE_ENV=test: e2e dựng AppModule trên DB dev, job chạy giữa chừng sẽ xóa dữ liệu của file test khác.
 * Timer dùng unref() để không giữ tiến trình khi tắt; onModuleDestroy hủy hết.
 */
@Injectable()
export class RetentionScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RetentionScheduler.name);
  private startupTimer: NodeJS.Timeout | null = null;
  private dailyTimer: NodeJS.Timeout | null = null;
  private running = false;
  private stopped = false;

  constructor(
    private readonly retention: RetentionService,
    @Inject(RETENTION_ENV) private readonly env: NodeJS.ProcessEnv,
  ) {}

  /** Chỉ hẹn giờ rồi trả về ngay (tiêu chí 47). */
  onApplicationBootstrap(): void {
    if (nodeEnvOf(this.env) === 'test') return;
    this.startupTimer = setTimeout(() => {
      this.startupTimer = null;
      void this.run();
    }, STARTUP_DELAY_MS);
    this.startupTimer.unref();
    this.scheduleDaily();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    if (this.startupTimer) clearTimeout(this.startupTimer);
    if (this.dailyTimer) clearTimeout(this.dailyTimer);
    this.startupTimer = null;
    this.dailyTimer = null;
  }

  private scheduleDaily(): void {
    if (this.stopped) return;
    this.dailyTimer = setTimeout(() => {
      this.dailyTimer = null;
      void this.run().finally(() => this.scheduleDaily());
    }, msUntilNextVnTime(new Date(), DAILY_HOUR_VN));
    this.dailyTimer.unref();
  }

  /** Một lần xóa; lỗi chỉ ghi tên/mã (không ghi message, có thể chứa chuỗi kết nối), không làm sập app. */
  private async run(): Promise<void> {
    if (this.running) {
      this.logger.warn('Xóa dữ liệu quá hạn: lần trước chưa xong, bỏ qua lần này');
      return;
    }
    this.running = true;
    try {
      const now = new Date();
      await this.retention.purge(now);
      // FR-43: buổi bỏ dở quá 24 giờ → ABANDONED + thông báo.
      await this.retention.sweepAbandoned(now);
    } catch (err) {
      const name = err instanceof Error ? err.name : 'UnknownError';
      const code = typeof err === 'object' && err !== null && 'code' in err ? ` ${String(err.code)}` : '';
      this.logger.error(`Xóa dữ liệu quá hạn thất bại: ${name}${code}`);
    } finally {
      this.running = false;
    }
  }
}
