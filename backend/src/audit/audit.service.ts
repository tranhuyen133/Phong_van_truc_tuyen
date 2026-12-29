import { BadRequestException, Injectable } from '@nestjs/common';
import type { AdminAction, AdminTargetType, Prisma } from '@prisma/client';
import { VN_OFFSET_MS, vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { WORKSPACE_ID } from '../workspace/workspace.service.js';
import { auditCsv } from './audit-csv.js';
import { recordAdminAction } from './audit-log.js';

export const AUDIT_PAGE_SIZE = 50;
export const AUDIT_DEFAULT_DAYS = 30;
export const AUDIT_MAX_RANGE_DAYS = 366;
export const AUDIT_EXPORT_MAX = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;
const NEWEST_FIRST = [{ createdAt: 'desc' }, { id: 'desc' }] satisfies Prisma.AdminAuditLogOrderByWithRelationInput[];
const SELECT = {
  id: true,
  action: true,
  targetType: true,
  targetId: true,
  createdAt: true,
  actor: { select: { id: true, name: true } },
} satisfies Prisma.AdminAuditLogSelect;

export interface AuditActor {
  id: string;
  name: string;
}

export interface AuditFilter {
  action?: AdminAction;
  actorId?: string;
  from?: string;
  to?: string;
}

export interface AuditLogDto {
  id: string;
  action: AdminAction;
  targetType: AdminTargetType;
  targetId: string;
  createdAt: Date;
  /** null khi tài khoản người làm đã bị xóa. Chỉ tên, không email. */
  actor: AuditActor | null;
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

  async list(q: AuditFilter & { cursor?: string }, now = new Date()): Promise<AuditLogPage> {
    const rows = await this.prisma.adminAuditLog.findMany({
      where: this.filter(q, now).where,
      orderBy: NEWEST_FIRST,
      ...(q.cursor ? { cursor: { id: q.cursor }, skip: 1 } : {}),
      take: AUDIT_PAGE_SIZE + 1,
      select: SELECT,
    });
    const page = rows.slice(0, AUDIT_PAGE_SIZE);
    return { items: page, nextCursor: rows.length > AUDIT_PAGE_SIZE ? page[page.length - 1].id : null };
  }

  /** Những người có ít nhất một dòng nhật ký, kể cả người nay không còn quyền quản trị. */
  actors(): Promise<AuditActor[]> {
    return this.prisma.user.findMany({
      where: { adminAuditLogs: { some: {} } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true },
    });
  }

  /** Đọc và ghi dòng "Xuất dữ liệu" trong một transaction: không ghi được nhật ký thì cũng không có file. */
  async exportCsv(adminId: string, q: AuditFilter, now = new Date()): Promise<{ filename: string; content: string }> {
    const { where, fromDay, toDay } = this.filter(q, now);
    const rows = await this.prisma.$transaction(async (tx) => {
      const found = await tx.adminAuditLog.findMany({ where, orderBy: NEWEST_FIRST, take: AUDIT_EXPORT_MAX + 1, select: SELECT });
      if (found.length > AUDIT_EXPORT_MAX) {
        throw new BadRequestException('Mỗi lần xuất tối đa 5.000 dòng. Hãy thu hẹp khoảng ngày hoặc bộ lọc.');
      }
      await recordAdminAction(tx, { actorId: adminId, action: 'AUDIT_EXPORT', targetType: 'WORKSPACE', targetId: WORKSPACE_ID });
      return found;
    });
    return { filename: `nhat-ky-${fromDay}-den-${toDay}.csv`, content: auditCsv(rows) };
  }

  /** Kiểm khoảng ngày và dựng điều kiện lọc, dùng chung cho xem và xuất. */
  private filter(q: AuditFilter, now: Date): { where: Prisma.AdminAuditLogWhereInput; fromDay: string; toDay: string } {
    const toDay = q.to ?? vnDay(now);
    const to = vnStart(toDay);
    if (to === null) throw new BadRequestException('Ngày không hợp lệ.');
    const fromDay = q.from ?? vnDay(new Date(to - (AUDIT_DEFAULT_DAYS - 1) * DAY_MS));
    const from = vnStart(fromDay);
    if (from === null) throw new BadRequestException('Ngày không hợp lệ.');
    if (from > to) throw new BadRequestException('"Từ ngày" phải trước hoặc bằng "Đến ngày".');
    if ((to - from) / DAY_MS + 1 > AUDIT_MAX_RANGE_DAYS) throw new BadRequestException(`Khoảng ngày tối đa ${AUDIT_MAX_RANGE_DAYS} ngày.`);
    return {
      fromDay,
      toDay,
      where: {
        createdAt: { gte: new Date(from), lt: new Date(to + DAY_MS) },
        ...(q.action ? { action: q.action } : {}),
        ...(q.actorId ? { actorId: q.actorId } : {}),
      },
    };
  }
}
