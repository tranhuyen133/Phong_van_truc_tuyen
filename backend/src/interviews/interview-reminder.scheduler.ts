import { Inject, Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { nodeEnvOf } from '../config/env-check.js';
import { InterviewReminderService } from './interview-reminder.service.js';

export const REMINDER_ENV = Symbol('REMINDER_ENV');
const EVERY_MS = 60_000;

/**
 * Mỗi phút xem có buổi nào sắp tới giờ. Cùng cách với BillingScheduler: setTimeout tự viết, chỉ hẹn lần sau khi lần này xong
 * nên không chạy chồng; không chạy khi NODE_ENV=test (e2e gọi thẳng InterviewReminderService.remind).
 */
@Injectable()
export class InterviewReminderScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger(InterviewReminderScheduler.name);
  private timer: NodeJS.Timeout | null = null;
  private stopped = false;

  constructor(
    private readonly reminder: InterviewReminderService,
    @Inject(REMINDER_ENV) private readonly env: NodeJS.ProcessEnv,
  ) {}

  onApplicationBootstrap(): void {
    if (nodeEnvOf(this.env) === 'test') return;
    this.schedule();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.run().finally(() => this.schedule());
    }, EVERY_MS);
    this.timer.unref();
  }

  private async run(): Promise<void> {
    try {
      await this.reminder.remind(new Date());
    } catch (err) {
      this.log.error(`Nhắc buổi sắp tới lỗi: ${err instanceof Error ? err.name : 'UnknownError'}`);
    }
  }
}
