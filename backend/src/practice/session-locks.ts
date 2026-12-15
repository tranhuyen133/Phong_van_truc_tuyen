import { Injectable } from '@nestjs/common';

/**
 * FR-07 spec Q2: khóa theo buổi, giữ trong bộ nhớ tiến trình (NFR-23: một tiến trình backend).
 * Dùng chung cho /opening, answers (stream) và lúc chấm ở /end: mỗi buổi chỉ một lời gọi AI dở.
 * Lớp chặn cuối ở DB: trùng `seq` (unique) → CONFLICT.
 */
@Injectable()
export class SessionLocks {
  private readonly held = new Map<string, symbol>();

  /** Trả hàm nhả khóa, hoặc null nếu buổi đang bị giữ. Nhả nhiều lần an toàn, không nhả nhầm khóa của người giữ sau. */
  acquire(sessionId: string): (() => void) | null {
    if (this.held.has(sessionId)) return null;
    const token = Symbol(sessionId);
    this.held.set(sessionId, token);
    return () => {
      if (this.held.get(sessionId) === token) this.held.delete(sessionId);
    };
  }
}
