import { Injectable, NotFoundException } from '@nestjs/common';
import type { NotificationType, Prisma } from '@prisma/client';
import type { Role } from '../auth/role.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Loại thông báo gắn với một buổi luyện (xóa buổi thì xóa theo). */
export const SESSION_NOTIFICATIONS: NotificationType[] = ['FEEDBACK_READY', 'SESSION_ABANDONED'];

/** Loại dành cho phỏng vấn viên; target_id là id buổi phỏng vấn (xóa ứng viên thì xóa theo). */
export const INTERVIEW_NOTIFICATIONS: NotificationType[] = ['INTERVIEW_ASSIGNED', 'INVITE_ACCEPTED', 'INVITE_DECLINED', 'INTERVIEW_SOON'];

/** Số thông báo tối đa trả một lần (mới nhất trước). */
export const LIST_LIMIT = 50;

export interface NotificationDto {
  id: string;
  type: NotificationType;
  targetId: string;
  readAt: Date | null;
  createdAt: Date;
  /** Chỉ có ở loại dành cho phỏng vấn viên, đọc từ buổi lúc xem; null nếu buổi vừa bị xóa. */
  interview?: { candidateName: string; title: string; startsAt: Date } | null;
}
/** Người đang xem. */
export interface Reader {
  id: string;
  role: Role;
}

/**
 * Mỗi vai trò chỉ thấy loại của mình: người bị thu hồi vai trò phỏng vấn viên không còn đọc được tên ứng viên, và phỏng vấn viên
 * không thấy link dẫn tới trang luyện tập mà họ không vào được.
 */
const visibleTo = ({ id, role }: Reader) =>
  ({ userId: id, type: role === 'INTERVIEWER' ? { in: INTERVIEW_NOTIFICATIONS } : { notIn: INTERVIEW_NOTIFICATIONS } }) satisfies Prisma.NotificationWhereInput;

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

  async list(reader: Reader, unreadOnly: boolean): Promise<{ items: NotificationDto[]; unreadCount: number }> {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { ...visibleTo(reader), ...(unreadOnly ? { readAt: null } : {}) },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: LIST_LIMIT,
        select: { id: true, type: true, targetId: true, readAt: true, createdAt: true },
      }),
      this.unreadCount(reader),
    ]);
    return { items: await this.withInterviews(items), unreadCount };
  }

  private async withInterviews(items: NotificationDto[]): Promise<NotificationDto[]> {
    const ids = items.filter((n) => INTERVIEW_NOTIFICATIONS.includes(n.type)).map((n) => n.targetId);
    if (ids.length === 0) return items;
    const rows = await this.prisma.interview.findMany({
      where: { id: { in: ids } },
      select: { id: true, title: true, startsAt: true, candidate: { select: { name: true } } },
    });
    const byId = new Map(rows.map((i) => [i.id, { candidateName: i.candidate.name, title: i.title, startsAt: i.startsAt }]));
    return items.map((n) => (INTERVIEW_NOTIFICATIONS.includes(n.type) ? { ...n, interview: byId.get(n.targetId) ?? null } : n));
  }

  unreadCount(reader: Reader): Promise<number> {
    return this.prisma.notification.count({ where: { ...visibleTo(reader), readAt: null } });
  }

  /** Đánh dấu đã đọc; thông báo của người khác hoặc không có → 404. Đọc lại không đổi giờ đọc đầu. */
  async markRead(reader: Reader, id: string): Promise<void> {
    const found = await this.prisma.notification.findFirst({ where: { id, ...visibleTo(reader) }, select: { readAt: true } });
    if (!found) throw new NotFoundException('Không tìm thấy thông báo.');
    if (found.readAt) return;
    await this.prisma.notification.updateMany({ where: { id, userId: reader.id, readAt: null }, data: { readAt: new Date() } });
  }

  async markAllRead(reader: Reader): Promise<number> {
    const { count } = await this.prisma.notification.updateMany({ where: { ...visibleTo(reader), readAt: null }, data: { readAt: new Date() } });
    return count;
  }
}
