import { RunQueue, RunnerBusyError } from './run-queue.js';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

describe('RunQueue (tối đa N lượt cùng lúc, chờ có hạn)', () => {
  it('chạy tối đa 2 việc cùng lúc, việc thứ 3 chờ tới khi có chỗ', async () => {
    const q = new RunQueue(2, 1000);
    const a = deferred();
    const b = deferred();
    let running = 0;
    let peak = 0;
    const job = (d: { promise: Promise<void> }) => async () => {
      running++;
      peak = Math.max(peak, running);
      await d.promise;
      running--;
      return 'ok';
    };
    const p1 = q.run(job(a));
    const p2 = q.run(job(b));
    const p3 = q.run(async () => 'thu-ba');
    await new Promise((r) => setTimeout(r, 10));
    expect(running).toBe(2);
    a.resolve();
    expect(await p3).toBe('thu-ba');
    b.resolve();
    await Promise.all([p1, p2]);
    expect(peak).toBe(2);
  });

  it('chờ quá hạn → RunnerBusyError, việc đó không bao giờ chạy', async () => {
    const q = new RunQueue(1, 30);
    const a = deferred();
    const p1 = q.run(() => a.promise);
    let ran = false;
    await expect(q.run(async () => void (ran = true))).rejects.toBeInstanceOf(RunnerBusyError);
    a.resolve();
    await p1;
    await new Promise((r) => setTimeout(r, 10));
    expect(ran).toBe(false);
  });

  it('việc lỗi vẫn trả chỗ cho việc sau', async () => {
    const q = new RunQueue(1, 1000);
    await expect(q.run(async () => Promise.reject(new Error('hong')))).rejects.toThrow('hong');
    expect(await q.run(async () => 2)).toBe(2);
  });
});
