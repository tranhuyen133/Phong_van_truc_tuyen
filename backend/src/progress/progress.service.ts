import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { lastDaysVn, streaks, summarize, vnDate, type CriterionSummary, type Scores } from './progress.calc.js';

interface Rating {
  criterionKey: string;
  score: number;
}

export interface ProgressPoint {
  sessionId: string;
  date: string;
  level: string;
  averageScore: number;
  durationSec: number | null;
  scores: Scores;
}

export interface ProgressDto {
  track: { id: string; slug: string; nameVi: string; nameEn: string } | null;
  practicedTracks: { id: string; slug: string; nameVi: string; sessions: number }[];
  criteria: { key: string; name: string }[];
  points: ProgressPoint[];
  summary: {
    latestAverage: number | null;
    firstAverage: number | null;
    perCriterion: CriterionSummary[];
    strongest: string | null;
    weakest: string | null;
    latestStrengths: string[];
    latestImprovements: string[];
  };
}

export interface ActivityDto {
  days: { date: string; count: number }[];
  totalSessions: number;
  currentStreak: number;
  longestStreak: number;
}

const ACTIVITY_DAYS = 140;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Tiến bộ tính trực tiếp từ buổi đã chấm của chính người dùng; không lưu bản tổng hợp, không gọi AI. */
@Injectable()
export class ProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async progress(userId: string, trackId: string | undefined, limit = 8, mode: 'VERBAL' | 'CODE' = 'VERBAL'): Promise<ProgressDto> {
    // Mỗi lần chỉ một loại buổi: tiêu chí buổi CODE khác buổi hỏi đáp, trộn vào thì đường điểm sai nghĩa.
    const completed = { userId, mode, status: 'COMPLETED' as const, feedback: { isNot: null } };

    if (trackId) {
      const exists = await this.prisma.interviewTrack.findUnique({ where: { id: trackId }, select: { id: true } });
      if (!exists) throw new BadRequestException('Vị trí không tồn tại');
    }

    const grouped = await this.prisma.practiceSession.groupBy({
      by: ['trackId'],
      where: completed,
      _count: { _all: true },
      _max: { startedAt: true },
    });
    const empty: ProgressDto = {
      track: null,
      practicedTracks: [],
      criteria: [],
      points: [],
      summary: {
        latestAverage: null,
        firstAverage: null,
        perCriterion: [],
        strongest: null,
        weakest: null,
        latestStrengths: [],
        latestImprovements: [],
      },
    };
    if (grouped.length === 0) return empty;

    const latestFirst = [...grouped].sort(
      (a, b) => (b._max.startedAt?.getTime() ?? 0) - (a._max.startedAt?.getTime() ?? 0),
    );
    const trackIds = latestFirst.map((g) => g.trackId);
    const tracks = await this.prisma.interviewTrack.findMany({
      where: { id: { in: [...trackIds, ...(trackId ? [trackId] : [])] } },
      include: { criteria: { where: { appliesTo: { in: ['ALL', mode] } }, orderBy: { sortOrder: 'asc' } } },
    });
    const practicedTracks = latestFirst.map((g) => ({
      id: g.trackId,
      slug: tracks.find((t) => t.id === g.trackId)?.slug ?? '',
      nameVi: tracks.find((t) => t.id === g.trackId)?.nameVi ?? '',
      sessions: g._count._all,
    }));

    const selectedId = trackId ?? latestFirst[0].trackId;
    const track = tracks.find((t) => t.id === selectedId);
    if (!track) return { ...empty, practicedTracks };
    const keys = track.criteria.map((c) => c.key);

    const rows = await this.prisma.practiceSession.findMany({
      where: { ...completed, trackId: selectedId },
      orderBy: { startedAt: 'desc' },
      take: limit,
      include: { feedback: true },
    });
    rows.reverse(); // cũ → mới

    const points: ProgressPoint[] = rows.map((r) => {
      const ratings = (r.feedback?.ratings ?? []) as unknown as Rating[];
      const scores: Scores = Object.fromEntries(
        keys.map((k) => [k, ratings.find((x) => x.criterionKey === k)?.score ?? null]),
      );
      const known = Object.values(scores).filter((v): v is number => v !== null);
      return {
        sessionId: r.id,
        date: vnDate(r.startedAt),
        level: r.level,
        averageScore: known.length ? round1(known.reduce((a, b) => a + b, 0) / known.length) : 0,
        durationSec: r.endedAt ? Math.round((r.endedAt.getTime() - r.startedAt.getTime()) / 1000) : null,
        scores,
      };
    });

    const latest = rows.at(-1)?.feedback;
    return {
      track: { id: track.id, slug: track.slug, nameVi: track.nameVi, nameEn: track.nameEn },
      practicedTracks,
      criteria: track.criteria.map((c) => ({ key: c.key, name: c.nameVi })),
      points,
      summary: {
        latestAverage: points.at(-1)?.averageScore ?? null,
        firstAverage: points[0]?.averageScore ?? null,
        ...summarize(keys, points),
        latestStrengths: latest?.strengths ?? [],
        latestImprovements: latest?.improvements ?? [],
      },
    };
  }

  async activity(userId: string, now = new Date()): Promise<ActivityDto> {
    const days = lastDaysVn(ACTIVITY_DAYS, now);
    // Lấy dư 1 ngày phía trước để không hụt do lệch múi giờ; lọc lại theo ngày VN bên dưới.
    const since = new Date(Date.parse(`${days[0]}T00:00:00Z`) - 8 * 3_600_000);
    const rows = await this.prisma.practiceSession.findMany({
      where: { userId, startedAt: { gte: since } },
      select: { startedAt: true },
    });
    const counts = new Map<string, number>();
    for (const r of rows) {
      const d = vnDate(r.startedAt);
      counts.set(d, (counts.get(d) ?? 0) + 1);
    }
    const inRange = days.map((date) => ({ date, count: counts.get(date) ?? 0 }));
    const { current, longest } = streaks(
      inRange.filter((d) => d.count > 0).map((d) => d.date),
      days[days.length - 1],
    );
    return {
      days: inRange,
      totalSessions: inRange.reduce((n, d) => n + d.count, 0),
      currentStreak: current,
      longestStreak: longest,
    };
  }
}
