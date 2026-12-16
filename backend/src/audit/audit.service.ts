import { BadRequestException, Injectable } from '@nestjs/common';
import type { AdminAction, AdminTargetType } from '@prisma/client';
import { VN_OFFSET_MS, vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const AUDIT_PAGE_SIZE = 50;
export const AUDIT_DEFAULT_DAYS = 30;
export const AUDIT_MAX_RANGE_DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface AuditLogDto {
  id: string;
  action: AdminAction;
  targetType: AdminTargetType;
  targetId: string;
  createdAt: Date;
  /** null khi tài khoản người làm đã bị xóa. Chỉ tên, không email. */
  actor: { id: string; name: string } | null;
}

export interface AuditLogPage {
  items: AuditLogDto[];
  nextCursor: string | null;
}

/** 'YYYY-MM-DD' → mốc 0h ngày đó theo giờ VN (UTC); ngày không có thật → null. */
function vnStart(day: string): number | null {
  const t = Date.parse(`${day}T00:00:00.000Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== day) return null;
  return t - VN_OFFSET_MS;
}

/** FR-46: đọc nhật ký thao tác của ADMIN. Không có hàm sửa hay xóa (job xóa dữ liệu quá hạn xóa dòng quá 365 ngày). */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: { action?: AdminAction; from?: string; to?: string; cursor?: string }, now = new Date()): Promise<AuditLogPage> {
    const toDay = q.to ?? vnDay(now);
    const to = vnStart(toDay);
    const from = vnStart(q.from ?? new Date(Date.parse(`${toDay}T00:00:00.000Z`) - (AUDIT_DEFAULT_DAYS - 1) * DAY_MS).toISOString().slice(0, 10));
    if (from === null || to === null) throw new BadRequestException('Ngày không hợp lệ.');
    if (from > to) throw new BadRequestException('"Từ ngày" phải trước hoặc bằng "Đến ngày".');
    if ((to - from) / DAY_MS + 1 > AUDIT_MAX_RANGE_DAYS) throw new BadRequestException(`Khoảng ngày tối đa ${AUDIT_MAX_RANGE_DAYS} ngày.`);

    const rows = await this.prisma.adminAuditLog.findMany({
      where: { createdAt: { gte: new Date(from), lt: new Date(to + DAY_MS) }, ...(q.action ? { action: q.action } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      take: AUDIT_PAGE_SIZE + 1,
      select: {
        id: true,
        action: true,
        targetType: true,
        targetId: true,
        createdAt: true,
        actor: { select: { id: true, name: true } },
      },
    });
    const page = rows.slice(0, AUDIT_PAGE_SIZE);
    return { items: page, nextCursor: rows.length > AUDIT_PAGE_SIZE ? page[page.length - 1].id : null };
  }
}
