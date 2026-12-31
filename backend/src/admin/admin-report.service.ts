import { BadRequestException, Injectable } from '@nestjs/common';
import { vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** FR-47: khoảng dài nhất (ngày, tính cả hai đầu). */
export const MAX_REPORT_DAYS = 366;
const DAY_MS = 86_400_000;

export interface ReportDay {
  day: string;
  sessions: number;
  completed: number;
  aiCostUsd: number;
  activeUsers: number;
}

export interface ReportDto {
  from: string;
  to: string;
  totals: { sessions: number; completed: number; completionRate: number; aiCostUsd: number; activeUsers: number };
  days: ReportDay[];
}

/** 'YYYY-MM-DD' là ngày có thật (2026-02-30 thì không). */
function isRealDay(day: string): boolean {
  const d = new Date(`${day}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

/** 0h giờ VN của `day`, viết theo giờ UTC không múi giờ (cột thời gian trong DB lưu UTC không múi giờ). */
function vnMidnightUtc(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - 7 * 3_600_000).toISOString().replace('Z', '');
}

/**
 * FR-47: báo cáo quản trị theo khoảng ngày giờ VN. Chỉ trả số tổng; không email, tên, id người dùng hay id buổi.
 * Buổi tính theo lúc bắt đầu; chi phí gồm mọi mục đích AI (kể cả dòng đã ẩn danh khi tài khoản bị xóa).
 */
@Injectable()
export class AdminReportService {
  constructor(private readonly prisma: PrismaService) {}

  async report(from: string, to: string, now: Date = new Date()): Promise<ReportDto> {
    if (!isRealDay(from) || !isRealDay(to)) throw new BadRequestException('Ngày không có thật.');
    if (from > to) throw new BadRequestException('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
    const today = vnDay(now);
    if (to > today) throw new BadRequestException(`Ngày kết thúc không được quá hôm nay (${today}).`);
    const length = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
    if (length > MAX_REPORT_DAYS) throw new BadRequestException(`Khoảng tối đa ${MAX_REPORT_DAYS} ngày.`);

    const gte = vnMidnightUtc(from);
    const lt = vnMidnightUtc(new Date(Date.parse(to) + DAY_MS).toISOString().slice(0, 10));
    // Cột thời gian là timestamp không múi giờ (UTC): cộng 7 giờ rồi lấy ngày ra ngày giờ VN.
    const [sessionRows, costRows, users] = await Promise.all([
      this.prisma.$queryRaw<{ day: string; sessions: number; completed: number; users: number }[]>`
        SELECT (started_at + interval '7 hours')::date::text AS day,
               count(*)::int AS sessions,
               (count(*) FILTER (WHERE status = 'COMPLETED'))::int AS completed,
               count(DISTINCT user_id)::int AS users
        FROM practice_sessions
        WHERE started_at >= ${gte}::timestamp AND started_at < ${lt}::timestamp
        GROUP BY 1`,
      this.prisma.$queryRaw<{ day: string; micros: bigint }[]>`
        SELECT (created_at + interval '7 hours')::date::text AS day, sum(cost_usd_micros)::bigint AS micros
        FROM ai_usage
        WHERE created_at >= ${gte}::timestamp AND created_at < ${lt}::timestamp
        GROUP BY 1`,
      this.prisma.$queryRaw<{ users: number }[]>`
        SELECT count(DISTINCT user_id)::int AS users
        FROM practice_sessions
        WHERE started_at >= ${gte}::timestamp AND started_at < ${lt}::timestamp`,
    ]);

    const bySession = new Map(sessionRows.map((r) => [r.day, r]));
    const byCost = new Map(costRows.map((r) => [r.day, r.micros]));
    let totalMicros = 0n;
    const days: ReportDay[] = Array.from({ length }, (_, i) => {
      const day = new Date(Date.parse(from) + i * DAY_MS).toISOString().slice(0, 10);
      const s = bySession.get(day);
      const micros = byCost.get(day) ?? 0n;
      totalMicros += micros;
      return { day, sessions: s?.sessions ?? 0, completed: s?.completed ?? 0, aiCostUsd: Number(micros) / 1_000_000, activeUsers: s?.users ?? 0 };
    });
    const sessions = days.reduce((n, d) => n + d.sessions, 0);
    const completed = days.reduce((n, d) => n + d.completed, 0);
    return {
      from,
      to,
      totals: {
        sessions,
        completed,
        completionRate: sessions > 0 ? Math.round((completed / sessions) * 1000) / 10 : 0,
        aiCostUsd: Number(totalMicros) / 1_000_000,
        activeUsers: users[0]?.users ?? 0,
      },
      days,
    };
  }
}
