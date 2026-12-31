import { Injectable, Logger } from '@nestjs/common';
import { vnDay } from '../common/vn-time.js';
import { notifyMany } from '../notifications/notifications.service.js';
import { deleteCandidates } from '../interviews/delete-candidates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { WORKSPACE_ID } from '../workspace/workspace.service.js';

/** FR-15: dữ liệu luyện tập giữ 180 ngày (tính từ ended_at, hoặc started_at nếu chưa kết thúc). */
export const RETENTION_DAYS = 180;
/** FR-15, NFR-20: ai_usage giữ 12 tháng, tính là 365 ngày (đã chốt 8). */
export const AI_USAGE_RETENTION_DAYS = 365;
/** Token email đã hết hạn quá 1 ngày thì xóa (đã chốt 7). */
export const EMAIL_TOKEN_GRACE_DAYS = 1;
/** Spec cai-dat-phong-van: lời mời thành viên hết hạn quá 30 ngày thì xóa (có email của người chưa có tài khoản). */
export const INVITE_GRACE_DAYS = 30;
export const DEFAULT_BATCH = 500;
/** FR-43: thông báo giữ 90 ngày. */
export const NOTIFICATION_RETENTION_DAYS = 90;
/** FR-43: buổi IN_PROGRESS quá chừng này coi là bỏ dở (cùng luật effectiveStatus của PracticeService). */
export const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000;
/** FR-43: chỉ quét buổi bắt đầu trong 30 ngày gần đây; buổi cũ hơn không đáng báo nữa (và job 180 ngày sẽ xóa). */
export const SWEEP_WINDOW_DAYS = 30;
/** Giới hạn an toàn mỗi bảng mỗi lần chạy; còn thì lần sau xóa tiếp. */
export const MAX_BATCHES = 200;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface PurgeResult {
  sessions: number;
  aiUsage: number;
  dailyUsage: number;
  emailTokens: number;
  /** FR-38: CV không sửa quá 180 ngày, và JD đã lưu không sửa quá 180 ngày mà không còn CV nào gắn. */
  resumes: number;
  /** FR-43: thông báo quá 90 ngày. */
  notifications: number;
  /** FR-46: nhật ký thao tác quản trị quá 365 ngày. */
  auditLogs: number;
  /** Spec khong-gian-phong-van-vien: ứng viên quá số ngày lưu trong Cài đặt, xóa theo cả buổi. */
  candidates: number;
}

/** Một lô: số khóa đã chọn (để biết còn lô sau không) và số dòng thực sự xóa (lần chạy song song có thể xóa 0). */
interface BatchStep {
  found: number;
  deleted: number;
}

/**
 * Xóa thật dữ liệu quá hạn theo lô (spec don-dep-huong-cu mục 5). `now` là tham số để test truyền giờ giả.
 * So thời gian bằng Date của Node qua Prisma Client, không dùng now() của Postgres (cột TIMESTAMP(3) không múi giờ, ghi UTC).
 * Chạy song song an toàn: mỗi lô xóa theo khóa đã chọn; hai lần chọn trùng thì bên sau xóa 0 dòng.
 */
@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);

  constructor(private readonly prisma: PrismaService) {}

  async purge(now: Date, batch = DEFAULT_BATCH): Promise<PurgeResult> {
    const started = Date.now();
    const result: PurgeResult = {
      sessions: await this.inBatches('practice_sessions', batch, () => this.sessionBatch(now, batch)),
      aiUsage: await this.inBatches('ai_usage', batch, () => this.aiUsageBatch(now, batch)),
      // FR-40: bộ đếm lượt AI cho CV cùng mốc 180 ngày, cộng chung vào "hạn mức ngày".
      dailyUsage:
        (await this.inBatches('practice_daily_usage', batch, () => this.dailyUsageBatch(now, batch))) +
        (await this.inBatches('resume_ai_daily_usage', batch, () => this.cvAiUsageBatch(now, batch))),
      // Lời mời thành viên cũng là token gửi qua email, cộng chung.
      emailTokens:
        (await this.inBatches('email_tokens', batch, () => this.emailTokenBatch(now, batch))) +
        (await this.inBatches('member_invites', batch, () => this.memberInviteBatch(now, batch))),
      // JD đã lưu đi theo CV, cộng chung. Xóa CV trước: JD vừa hết CV gắn thì xóa luôn trong lần này.
      resumes:
        (await this.inBatches('resumes', batch, () => this.resumeBatch(now, batch))) +
        (await this.inBatches('saved_jobs', batch, () => this.savedJobBatch(now, batch))),
      notifications: await this.inBatches('notifications', batch, () => this.notificationBatch(now, batch)),
      auditLogs: await this.inBatches('admin_audit_logs', batch, () => this.auditLogBatch(now, batch)),
      candidates: await this.inBatches('candidates', batch, () => this.candidateBatch(now, batch)),
    };
    // Chỉ số đếm, không email, id hay nội dung (NFR-22).
    this.logger.log(
      `Xóa dữ liệu quá hạn: ${result.sessions} buổi, ${result.aiUsage} dòng ai_usage, ` +
        `${result.dailyUsage} hạn mức ngày, ${result.emailTokens} token email, ${result.resumes} CV, ${result.notifications} thông báo, ` +
        `${result.auditLogs} dòng nhật ký quản trị, ${result.candidates} ứng viên (${Date.now() - started} ms)`,
    );
    return result;
  }

  /** Mốc tính từ buổi muộn nhất, hoặc từ lúc tạo nếu chưa có buổi. Số ngày lưu do quản trị đặt (30/90/180). */
  private async candidateBatch(now: Date, batch: number): Promise<BatchStep> {
    const { retentionDays } = await this.prisma.workspaceSettings.findUniqueOrThrow({ where: { id: WORKSPACE_ID }, select: { retentionDays: true } });
    const cutoff = new Date(now.getTime() - retentionDays * DAY_MS);
    const expired = { createdAt: { lt: cutoff }, interviews: { none: { startsAt: { gte: cutoff } } } };
    const rows = await this.prisma.candidate.findMany({ where: expired, select: { id: true }, take: batch, orderBy: { id: 'asc' } });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    // Kiểm lại điều kiện lúc xóa: ứng viên vừa được hẹn buổi mới thì giữ.
    return { found: rows.length, deleted: await deleteCandidates(this.prisma, rows.map((r) => r.id), expired) };
  }

  private async memberInviteBatch(now: Date, batch: number): Promise<BatchStep> {
    const rows = await this.prisma.memberInvite.findMany({
      where: { expiresAt: { lt: new Date(now.getTime() - INVITE_GRACE_DAYS * DAY_MS) } },
      select: { id: true },
      take: batch,
      orderBy: { id: 'asc' },
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.memberInvite.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
    return { found: rows.length, deleted: count };
  }

  private async inBatches(table: string, batch: number, step: () => Promise<BatchStep>): Promise<number> {
    let total = 0;
    for (let i = 0; i < MAX_BATCHES; i++) {
      const { found, deleted } = await step();
      total += deleted;
      if (found < batch) return total;
    }
    this.logger.warn(`Xóa dữ liệu quá hạn: ${table} còn dòng sau ${MAX_BATCHES} lô, lần chạy sau xóa tiếp`);
    return total;
  }

  /** Buổi có COALESCE(ended_at, started_at) < mốc; viết thành started_at < mốc AND (ended_at < mốc OR ended_at null), đúng vì ended_at ≥ started_at. */
  private async sessionBatch(now: Date, batch: number): Promise<BatchStep> {
    const cutoff = new Date(now.getTime() - RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.practiceSession.findMany({
      where: { startedAt: { lt: cutoff }, OR: [{ endedAt: { lt: cutoff } }, { endedAt: null }] },
      select: { id: true },
      take: batch,
      orderBy: { id: 'asc' },
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const ids = rows.map((r) => r.id);
    // Giống xóa một buổi (FR-13): bản ghi chi phí giữ lại nhưng bỏ liên kết; lượt, nhận xét xóa theo (ON DELETE CASCADE).
    const [, deleted] = await this.prisma.$transaction([
      this.prisma.aiUsage.updateMany({ where: { sessionId: { in: ids } }, data: { sessionId: null } }),
      this.prisma.practiceSession.deleteMany({ where: { id: { in: ids } } }),
    ]);
    return { found: rows.length, deleted: deleted.count };
  }

  private async aiUsageBatch(now: Date, batch: number): Promise<BatchStep> {
    const cutoff = new Date(now.getTime() - AI_USAGE_RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.aiUsage.findMany({
      where: { createdAt: { lt: cutoff } },
      select: { id: true },
      take: batch,
      orderBy: { id: 'asc' },
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.aiUsage.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
    return { found: rows.length, deleted: count };
  }

  /** Cột `day` là ngày VN (@db.Date, lưu dạng nửa đêm UTC như PracticeService); mốc = ngày VN hôm nay − 180 ngày. */
  private async dailyUsageBatch(now: Date, batch: number): Promise<BatchStep> {
    const today = new Date(`${vnDay(now)}T00:00:00.000Z`);
    const cutoff = new Date(today.getTime() - RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.practiceDailyUsage.findMany({
      where: { day: { lt: cutoff } },
      select: { userId: true, day: true },
      take: batch,
      orderBy: [{ userId: 'asc' }, { day: 'asc' }],
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.practiceDailyUsage.deleteMany({
      where: { OR: rows.map((r) => ({ userId: r.userId, day: r.day })) },
    });
    return { found: rows.length, deleted: count };
  }

  /** FR-40: bộ đếm lượt AI cho CV, cùng mốc ngày VN như practice_daily_usage. */
  private async cvAiUsageBatch(now: Date, batch: number): Promise<BatchStep> {
    const today = new Date(`${vnDay(now)}T00:00:00.000Z`);
    const cutoff = new Date(today.getTime() - RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.resumeAiDailyUsage.findMany({
      where: { day: { lt: cutoff } },
      select: { userId: true, day: true },
      take: batch,
      orderBy: [{ userId: 'asc' }, { day: 'asc' }],
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.resumeAiDailyUsage.deleteMany({
      where: { OR: rows.map((r) => ({ userId: r.userId, day: r.day })) },
    });
    return { found: rows.length, deleted: count };
  }

  /** FR-38: CV có updated_at quá RETENTION_DAYS (sửa hoặc lưu lại thì tính lại từ đầu). */
  /**
   * FR-43: buổi IN_PROGRESS bắt đầu quá 24 giờ (trong cửa sổ 30 ngày) → ABANDONED, kèm thông báo. Một lô tối đa `batch`.
   * Chạy song song an toàn: UPDATE có điều kiện status = IN_PROGRESS; thông báo trùng thì bỏ qua (khóa duy nhất).
   */
  async sweepAbandoned(now: Date, batch = DEFAULT_BATCH): Promise<number> {
    const rows = await this.prisma.practiceSession.findMany({
      where: {
        status: 'IN_PROGRESS',
        startedAt: { lt: new Date(now.getTime() - ABANDON_AFTER_MS), gte: new Date(now.getTime() - SWEEP_WINDOW_DAYS * DAY_MS) },
      },
      select: { id: true },
      take: batch,
      orderBy: { startedAt: 'asc' },
    });
    if (rows.length === 0) return 0;
    // UPDATE có điều kiện + RETURNING: chỉ báo cho buổi thực sự vừa đổi (buổi vừa được chấm xong ở chỗ khác thì bỏ qua).
    const ids = rows.map((r) => r.id);
    const changed = await this.prisma.$queryRaw<{ id: string; user_id: string }[]>`
      UPDATE practice_sessions SET status = 'ABANDONED'
      WHERE id = ANY(${ids}::uuid[]) AND status = 'IN_PROGRESS'
      RETURNING id, user_id`;
    await notifyMany(
      this.prisma,
      changed.map((r) => ({ userId: r.user_id, type: 'SESSION_ABANDONED' as const, targetId: r.id })),
    );
    const count = changed.length;
    if (count) this.logger.log(`Buổi bỏ dở: ${count} buổi chuyển ABANDONED`);
    return count;
  }

  private async notificationBatch(now: Date, batch: number): Promise<BatchStep> {
    const cutoff = new Date(now.getTime() - NOTIFICATION_RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.notification.findMany({
      where: { createdAt: { lt: cutoff } },
      select: { id: true },
      take: batch,
      orderBy: { id: 'asc' },
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.notification.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
    return { found: rows.length, deleted: count };
  }

  /** FR-46: 12 tháng, tính là 365 ngày như ai_usage. */
  private async auditLogBatch(now: Date, batch: number): Promise<BatchStep> {
    const cutoff = new Date(now.getTime() - AI_USAGE_RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.adminAuditLog.findMany({
      where: { createdAt: { lt: cutoff } },
      select: { id: true },
      take: batch,
      orderBy: { id: 'asc' },
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.adminAuditLog.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
    return { found: rows.length, deleted: count };
  }

  private async resumeBatch(now: Date, batch: number): Promise<BatchStep> {
    const cutoff = new Date(now.getTime() - RETENTION_DAYS * DAY_MS);
    const rows = await this.prisma.resume.findMany({
      where: { updatedAt: { lt: cutoff } },
      select: { id: true },
      take: batch,
      orderBy: { id: 'asc' },
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.resume.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
    return { found: rows.length, deleted: count };
  }

  private async savedJobBatch(now: Date, batch: number): Promise<BatchStep> {
    const expired = { updatedAt: { lt: new Date(now.getTime() - RETENTION_DAYS * DAY_MS) }, resumes: { none: {} } };
    const rows = await this.prisma.savedJob.findMany({ where: expired, select: { id: true }, take: batch, orderBy: { id: 'asc' } });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    // Kiểm lại điều kiện lúc xóa: JD vừa được sửa hoặc gắn vào CV thì giữ.
    const { count } = await this.prisma.savedJob.deleteMany({ where: { id: { in: rows.map((r) => r.id) }, ...expired } });
    return { found: rows.length, deleted: count };
  }

  private async emailTokenBatch(now: Date, batch: number): Promise<BatchStep> {
    const cutoff = new Date(now.getTime() - EMAIL_TOKEN_GRACE_DAYS * DAY_MS);
    const rows = await this.prisma.emailToken.findMany({
      where: { expiresAt: { lt: cutoff } },
      select: { id: true },
      take: batch,
      orderBy: { id: 'asc' },
    });
    if (rows.length === 0) return { found: 0, deleted: 0 };
    const { count } = await this.prisma.emailToken.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
    return { found: rows.length, deleted: count };
  }
}
