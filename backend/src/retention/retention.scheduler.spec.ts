import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RetentionScheduler } from './retention.scheduler.js';
import type { RetentionService } from './retention.service.js';

// Spec don-dep-huong-cu T9 (tiêu chí 37, 38, 39, 47): hẹn giờ bằng setTimeout tự viết, kiểm bằng fake timers.
const PHUT = 60_000;
const GIO = 60 * PHUT;
const ZERO = { sessions: 0, aiUsage: 0, dailyUsage: 0, emailTokens: 0, resumes: 0, notifications: 0, auditLogs: 0 };

function dung(env: NodeJS.ProcessEnv) {
  const purge = vi.fn().mockResolvedValue(ZERO);
  const sweepAbandoned = vi.fn().mockResolvedValue(0);
  const scheduler = new RetentionScheduler({ purge, sweepAbandoned } as unknown as RetentionService, env);
  return { purge, sweepAbandoned, scheduler };
}

describe('RetentionScheduler', () => {
  beforeEach(() => {
    // 02:58 giờ VN: lần sau khởi động rơi vào 02:59, lần hằng ngày vào 03:00.
    vi.useFakeTimers({ now: new Date('2026-12-14T19:58:00Z') });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('37. NODE_ENV=test: không hẹn giờ nào, không gọi purge', async () => {
    const { purge, scheduler } = dung({ NODE_ENV: 'test' });
    scheduler.onApplicationBootstrap();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(48 * GIO);
    expect(purge).not.toHaveBeenCalled();
  });

  it('47. onApplicationBootstrap trả về ngay (không await purge), chưa gọi purge trước 60 giây', () => {
    const { purge, scheduler } = dung({ NODE_ENV: 'development' });
    const ret: unknown = scheduler.onApplicationBootstrap();
    expect(ret).toBeUndefined();
    expect(purge).not.toHaveBeenCalled();
    vi.advanceTimersByTime(PHUT - 1);
    expect(purge).not.toHaveBeenCalled();
  });

  it('38. sau 60 giây gọi purge một lần; tới 03:00 VN gọi tiếp; rồi mỗi ngày một lần', async () => {
    const { purge, scheduler } = dung({ NODE_ENV: 'development' });
    scheduler.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(PHUT);
    expect(purge).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(PHUT); // 03:00 VN
    expect(purge).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(24 * GIO);
    expect(purge).toHaveBeenCalledTimes(3);
    scheduler.onModuleDestroy();
  });

  it('FR-43: mỗi lần chạy, sau purge thì quét buổi bỏ dở (cùng "bây giờ")', async () => {
    const { purge, sweepAbandoned, scheduler } = dung({ NODE_ENV: 'development' });
    scheduler.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(PHUT);
    expect(sweepAbandoned).toHaveBeenCalledTimes(1);
    expect(sweepAbandoned.mock.calls[0][0]).toEqual(purge.mock.calls[0][0]);
    expect(purge.mock.invocationCallOrder[0]).toBeLessThan(sweepAbandoned.mock.invocationCallOrder[0]);
    scheduler.onModuleDestroy();
  });

  it('38. purge ném lỗi: ghi log tên/mã lỗi (không ghi message), lần hẹn kế tiếp vẫn đặt', async () => {
    const { purge, scheduler } = dung({ NODE_ENV: 'production' });
    const err = Object.assign(new Error('chi-tiet-bi-mat postgres://u:p@h/db'), { code: 'P1001' });
    purge.mockRejectedValue(err);
    const errors: string[] = [];
    vi.spyOn(Logger.prototype, 'error').mockImplementation((m: unknown) => {
      errors.push(String(m));
    });
    scheduler.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * PHUT);
    expect(purge).toHaveBeenCalledTimes(2);
    expect(errors.join('\n')).toContain('P1001');
    expect(errors.join('\n')).not.toContain('chi-tiet-bi-mat');
    await vi.advanceTimersByTimeAsync(24 * GIO);
    expect(purge).toHaveBeenCalledTimes(3);
    scheduler.onModuleDestroy();
  });

  it('không chạy chồng: lần trước chưa xong thì lần sau bỏ qua', async () => {
    const { purge, scheduler } = dung({ NODE_ENV: 'development' });
    let xong: () => void = () => undefined;
    purge.mockImplementationOnce(() => new Promise((r) => (xong = () => r(ZERO))));
    scheduler.onApplicationBootstrap();
    await vi.advanceTimersByTimeAsync(2 * PHUT); // lần 02:59 còn treo khi tới 03:00
    expect(purge).toHaveBeenCalledTimes(1);
    xong();
    await vi.advanceTimersByTimeAsync(24 * GIO);
    expect(purge).toHaveBeenCalledTimes(2);
    scheduler.onModuleDestroy();
  });

  it('39. onModuleDestroy hủy mọi hẹn giờ: không còn timer, không gọi purge nữa', async () => {
    const { purge, scheduler } = dung({ NODE_ENV: 'development' });
    scheduler.onApplicationBootstrap();
    expect(vi.getTimerCount()).toBe(2);
    scheduler.onModuleDestroy();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(48 * GIO);
    expect(purge).not.toHaveBeenCalled();
  });
});
