import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { AiConfig } from '../ai/ai-config.js';
import { AI_CONFIG } from '../ai/ai.service.js';
import { nextMonthKey, vnDay } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Tháng sớm nhất có thể xem (sản phẩm bắt đầu chạy năm 2026; ai_usage cũ hơn 12 tháng bị xóa theo FR-15). */
const THANG_DAU = '2026-01';
const PURPOSES = ['TURN', 'FEEDBACK'] as const;

export interface UsageDto {
  month: string;
  budgetUsd: number;
  spentUsd: number;
  /** Phần trăm đã dùng so với trần, làm tròn 1 chữ số thập phân. */
  percent: number;
  aiEnabled: boolean;
  byPurpose: Array<{ purpose: (typeof PURPOSES)[number]; spentUsd: number; calls: number }>;
  sessionsByDay: Array<{ day: string; count: number }>;
}

const usd = (micros: bigint): number => Number(micros) / 1_000_000;

/**
 * FR-20: số liệu tổng hợp cho quản trị. Chỉ trả tổng (tiền, số lời gọi, số buổi theo ngày);
 * không trả email, tên, id người dùng hay id buổi (NFR-14).
 */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(AI_CONFIG) private readonly config: AiConfig,
  ) {}

  async usage(month: string | undefined, now: Date = new Date()): Promise<UsageDto> {
    const today = vnDay(now);
    const current = today.slice(0, 7);
    const m = month ?? current;
    if (m < THANG_DAU || m > current) {
      throw new BadRequestException(`Tháng phải từ ${THANG_DAU} tới tháng hiện tại (${current}).`);
    }
    const next = nextMonthKey(`${m}-01`);
    // Cùng ranh giới tháng giờ VN với kiểm trần (monthRangeVn).
    const gte = new Date(`${m}-01T00:00:00+07:00`);
    const lt = new Date(`${next}T00:00:00+07:00`);

    const [groups, daily] = await Promise.all([
      this.prisma.aiUsage.groupBy({
        by: ['purpose'],
        where: { createdAt: { gte, lt } },
        _sum: { costUsdMicros: true },
        _count: { _all: true },
      }),
      // practice_daily_usage.day là ngày giờ VN (kiểu date): số buổi được tạo, buổi đã xóa vẫn tính (như hạn mức FR-05).
      this.prisma.practiceDailyUsage.groupBy({
        by: ['day'],
        where: { day: { gte: new Date(`${m}-01`), lt: new Date(next) } },
        _sum: { count: true },
      }),
    ]);

    const byPurpose = PURPOSES.map((purpose) => {
      const g = groups.find((x) => x.purpose === purpose);
      return { purpose, spentUsd: usd(g?._sum.costUsdMicros ?? 0n), calls: g?._count._all ?? 0 };
    });
    const spentMicros = groups.reduce((s, g) => s + (g._sum.costUsdMicros ?? 0n), 0n);
    const budgetUsd = this.config.monthlyBudgetUsd;

    const counts = new Map(daily.map((d) => [d.day.toISOString().slice(0, 10), d._sum.count ?? 0]));
    // Tháng hiện tại: tới hôm nay; tháng trước: đủ mọi ngày.
    const lastDay = m === current ? Number(today.slice(8, 10)) : daysInMonth(m);
    const sessionsByDay = Array.from({ length: lastDay }, (_, i) => {
      const day = `${m}-${String(i + 1).padStart(2, '0')}`;
      return { day, count: counts.get(day) ?? 0 };
    });

    return {
      month: m,
      budgetUsd,
      spentUsd: usd(spentMicros),
      percent: budgetUsd > 0 ? Math.round((usd(spentMicros) / budgetUsd) * 1000) / 10 : 0,
      // Công tắc AI_ENABLED (specs/chuan-bi-ra-mat R3) chưa làm: AI luôn bật.
      aiEnabled: true,
      byPurpose,
      sessionsByDay,
    };
  }
}

function daysInMonth(month: string): number {
  const [y, mo] = month.split('-').map(Number);
  return new Date(Date.UTC(y, mo, 0)).getUTCDate();
}
