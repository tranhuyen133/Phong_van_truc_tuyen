import { afterEach, describe, expect, it, vi } from 'vitest';
import { BillingScheduler } from './billing.scheduler.js';
import type { BillingService } from './billing.service.js';

describe('BillingScheduler', () => {
  afterEach(() => vi.useRealTimers());

  it('NODE_ENV=test: không hẹn giờ, không chạy', async () => {
    vi.useFakeTimers();
    const housekeeping = vi.fn().mockResolvedValue(undefined);
    const s = new BillingScheduler({ housekeeping } as unknown as BillingService, { NODE_ENV: 'test' });
    s.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * 24 * 60 * 60 * 1000);
    expect(housekeeping).not.toHaveBeenCalled();
    s.onModuleDestroy();
  });

  it('dev: chạy sau 90 giây khởi động, lỗi không làm sập; tắt thì hủy hẹn giờ', async () => {
    vi.useFakeTimers();
    const housekeeping = vi.fn().mockRejectedValue(new Error('db'));
    const s = new BillingScheduler({ housekeeping } as unknown as BillingService, { NODE_ENV: 'development' });
    s.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(89_000);
    expect(housekeeping).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(housekeeping).toHaveBeenCalledTimes(1);
    s.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(3 * 24 * 60 * 60 * 1000);
    expect(housekeeping).toHaveBeenCalledTimes(1);
  });
});
