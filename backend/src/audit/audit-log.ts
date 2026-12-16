import type { AdminAction, AdminTargetType, Prisma } from '@prisma/client';

export interface AdminAuditEntry {
  actorId: string;
  action: AdminAction;
  targetType: AdminTargetType;
  targetId: string;
}

/**
 * FR-46: ghi một dòng nhật ký thao tác của ADMIN, luôn trong transaction của chính thao tác đó: thao tác lỗi thì không có
 * dòng, có thao tác thì chắc chắn có dòng. Chỉ id và loại; không email, không lý do tự do, không nội dung.
 */
export async function recordAdminAction(tx: Prisma.TransactionClient, entry: AdminAuditEntry): Promise<void> {
  await tx.adminAuditLog.create({ data: entry });
}
