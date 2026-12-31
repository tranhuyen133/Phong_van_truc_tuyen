export class RunnerBusyError extends Error {
  constructor() {
    super('Máy chấm đang bận');
  }
}

/**
 * Giới hạn số lượt chạy cùng lúc (máy chủ nhỏ). Hết chỗ thì xếp hàng; chờ quá `waitMs` thì báo bận.
 * Chỗ trống được trao thẳng cho người chờ đầu hàng, nên lượt mới không chen ngang được.
 */
export class RunQueue {
  private active = 0;
  private waiters: Array<() => void> = [];

  constructor(
    private readonly max: number,
    private readonly waitMs: number,
  ) {}

  async run<T>(job: () => Promise<T>): Promise<T> {
    if (this.active < this.max) this.active++;
    else await this.wait();
    try {
      return await job();
    } finally {
      const next = this.waiters.shift();
      if (next) next();
      else this.active--;
    }
  }

  private wait(): Promise<void> {
    return new Promise((resolve, reject) => {
      const take = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((w) => w !== take);
        reject(new RunnerBusyError());
      }, this.waitMs);
      this.waiters.push(take);
    });
  }
}
