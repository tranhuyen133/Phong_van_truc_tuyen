import { Injectable, NotFoundException } from '@nestjs/common';
import type { NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

/** Loại thông báo gắn với một buổi luyện (xóa buổi thì xóa theo). */
export const SESSION_NOTIFICATIONS: NotificationType[] = ['FEEDBACK_READY', 'SESSION_ABANDONED'];

/** Số thông báo tối đa trả một lần (mới nhất trước). */
export const LIST_LIMIT = 50;

export interface NotificationDto {
  id: string;
  type: NotificationType;
  targetId: string;
  readAt: Date | null;
  createdAt: Date;
}

type Db = Pick<Prisma.TransactionClient, 'notification'>;

export interface NotificationRow {
  userId: string;
  type: NotificationType;
  targetId: string;
}

const isForeignKeyError = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 'P2003';

/**
 * Ghi nhiều thông báo cho job hằng ngày (không nhân đôi). Người dùng có thể vừa xóa tài khoản giữa lúc job chọn và lúc ghi:
 * khi đó lệnh gộp lỗi khóa ngoại, nên ghi lại từng dòng và bỏ qua dòng của tài khoản đã xóa. Trả số dòng ghi được.
 */
export async function notifyMany(db: Db, rows: NotificationRow[]): Promise<number> {
  if (rows.length === 0) return 0;
  try {
    return (await db.notification.createMany({ data: rows, skipDuplicates: true })).count;
  } catch (e) {
    if (!isForeignKeyError(e)) throw e;
  }
  let count = 0;
  for (const row of rows) {
    try {
      count += (await db.notification.createMany({ data: [row], skipDuplicates: true })).count;
    } catch (e) {
      if (!isForeignKeyError(e)) throw e;
    }
  }
  return count;
}

/** Câu ghi thông báo (không nhân đôi). Dùng được trong `$transaction([...])` dạng mảng. */
export function notificationWrite(db: Db, userId: string, type: NotificationType, targetId: string) {
  return db.notification.createMany({ data: [{ userId, type, targetId }], skipDuplicates: true });
}

/**
 * FR-43 (specs/thong-bao): thông báo trong ứng dụng. Chỉ lưu loại và id đối tượng, không chép nội dung buổi.
 * Khóa duy nhất (user, loại, đối tượng) + skipDuplicates: chạy lại job hay gọi lại API không nhân đôi.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Tạo thông báo; đã có thì bỏ qua. Truyền `db` để ghi trong cùng transaction với sự kiện. */
  async notify(userId: string, type: NotificationType, targetId: string, db: Db = this.prisma): Promise<void> {
    await notificationWrite(db, userId, type, targetId);
  }

  async list(userId: string, unreadOnly: boolean): Promise<{ items: NotificationDto[]; unreadCount: number }> {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId, ...(unreadOnly ? { readAt: null } : {}) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: LIST_LIMIT,
        select: { id: true, type: true, targetId: true, readAt: true, createdAt: true },
      }),
      this.unreadCount(userId),
    ]);
    return { items, unreadCount };
  }

  unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, readAt: null } });
  }

  /** Đánh dấu đã đọc; thông báo của người khác hoặc không có → 404. Đọc lại không đổi giờ đọc đầu. */
  async markRead(userId: string, id: string): Promise<void> {
    const found = await this.prisma.notification.findFirst({ where: { id, userId }, select: { readAt: true } });
    if (!found) throw new NotFoundException('Không tìm thấy thông báo.');
    if (found.readAt) return;
    await this.prisma.notification.updateMany({ where: { id, userId, readAt: null }, data: { readAt: new Date() } });
  }

  async markAllRead(userId: string): Promise<number> {
    const { count } = await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    return count;
  }
}
