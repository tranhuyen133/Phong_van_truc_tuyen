import { afterEach, describe, expect, it, vi } from 'vitest';
import { InterviewReminderScheduler } from './interview-reminder.scheduler.js';
import type { InterviewReminderService } from './interview-reminder.service.js';

describe('InterviewReminderScheduler', () => {
  afterEach(() => vi.useRealTimers());
  const make = (remind: ReturnType<typeof vi.fn>, env: string) =>
    new InterviewReminderScheduler({ remind } as unknown as InterviewReminderService, { NODE_ENV: env });

  it('NODE_ENV=test: không hẹn giờ, không chạy', async () => {
    vi.useFakeTimers();
    const remind = vi.fn().mockResolvedValue(0);
    const s = make(remind, 'test');
    s.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(remind).not.toHaveBeenCalled();
    s.onModuleDestroy();
  });

  it('dev: chạy mỗi phút, lỗi không làm dừng; tắt thì hủy hẹn giờ', async () => {
    vi.useFakeTimers();
    const remind = vi.fn().mockRejectedValue(new Error('db'));
    const s = make(remind, 'development');
    s.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(3 * 60_000 + 1000);
    expect(remind).toHaveBeenCalledTimes(3);
    s.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(10 * 60_000);
    expect(remind).toHaveBeenCalledTimes(3);
  });

  it('lần trước chưa xong thì không chạy chồng', async () => {
    vi.useFakeTimers();
    let finish = () => {};
    const remind = vi.fn(() => new Promise<void>((r) => (finish = r)));
    const s = make(remind, 'development');
    s.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(remind).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(remind).toHaveBeenCalledTimes(2);
    s.onModuleDestroy();
  });
});
