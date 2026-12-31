import { Injectable } from '@nestjs/common';

export const UPLOADS_PER_HOUR = 10;
const WINDOW_MS = 60 * 60 * 1000;

/**
 * FR-38: mỗi người tối đa N lần tải CV mỗi giờ (xóa rồi tải lại không né được giới hạn 5 CV, mỗi lần tốn một lời gọi AI).
 * Đếm trong bộ nhớ: một máy chủ (NFR-23); khởi động lại thì đếm lại.
 */
@Injectable()
export class ResumeUploadLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number = UPLOADS_PER_HOUR,
    private readonly now: () => number = Date.now,
  ) {}

  /** Còn lượt thì ghi một lần và trả true; hết thì false. */
  take(userId: string): boolean {
    const since = this.now() - WINDOW_MS;
    const list = (this.hits.get(userId) ?? []).filter((t) => t > since);
    if (list.length >= this.limit) {
      this.hits.set(userId, list);
      return false;
    }
    list.push(this.now());
    this.hits.set(userId, list);
    if (this.hits.size > 10_000) {
      for (const [k, v] of this.hits) if (v.every((t) => t <= since)) this.hits.delete(k);
    }
    return true;
  }
}
