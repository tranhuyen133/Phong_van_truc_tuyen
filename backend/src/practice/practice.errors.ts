import type { TurnKind } from '@prisma/client';

/** FR-07 spec Q3: sự kiện `done` của một lượt AI đã lưu. */
export interface TurnDone {
  turnId: string;
  kind: TurnKind;
  questionIndex: number;
  sessionStatus: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
  text: string;
}

/** Lượt đã được lưu bởi yêu cầu khác (trùng `seq`): sự kiện `error` mã CONFLICT, client tải lại buổi. */
export class TurnConflictError extends Error {
  readonly code = 'CONFLICT';
  constructor() {
    super('Lượt này đã được lưu ở một yêu cầu khác. Đang tải lại buổi luyện.');
    this.name = 'TurnConflictError';
  }
}
