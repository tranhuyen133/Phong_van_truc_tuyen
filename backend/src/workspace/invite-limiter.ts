import { Injectable } from '@nestjs/common';

export const INVITES_PER_HOUR = 30;
const WINDOW_MS = 60 * 60 * 1000;

/** Mỗi quản trị viên tối đa 30 email mời một giờ. Đếm trong bộ nhớ: một máy chủ (NFR-23), như ResumeUploadLimiter. */
@Injectable()
export class InviteLimiter {
  private readonly hits = new Map<string, number[]>();

  /** Còn đủ `n` lượt thì ghi nhận và trả true; không đủ thì không ghi gì. */
  take(userId: string, n: number, now = Date.now()): boolean {
    const recent = (this.hits.get(userId) ?? []).filter((t) => t > now - WINDOW_MS);
    const ok = recent.length + n <= INVITES_PER_HOUR;
    this.hits.set(userId, ok ? [...recent, ...Array<number>(n).fill(now)] : recent);
    return ok;
  }
}
