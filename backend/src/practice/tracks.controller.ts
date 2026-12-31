import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface TrackDto {
  id: string;
  industry: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  levels: string[];
  /** FR-48: có ít nhất một đề vòng code đang bật cho vị trí; false thì màn chọn buổi không hiện "Vòng code". */
  codeRound: boolean;
  criteria: { key: string; nameVi: string; nameEn: string; description: string }[];
}

/** Danh sách vị trí luyện tập đang bật (dữ liệu cấu hình, xem prisma/seed.ts). */
@Controller('tracks')
export class TracksController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(): Promise<TrackDto[]> {
    const [tracks, questions] = await Promise.all([
      this.tracks(),
      this.prisma.question.findMany({ where: { active: true }, select: { trackSlugs: true } }),
    ]);
    const withCode = new Set(questions.flatMap((q) => q.trackSlugs));
    // Đề gắn vị trí theo slug (không theo ngành); vòng code chỉ có ở ngành IT.
    return tracks.map((t) => ({ ...t, codeRound: t.industry === 'it' && withCode.has(t.slug) }));
  }

  private tracks() {
    return this.prisma.interviewTrack.findMany({
      where: { active: true },
      orderBy: [{ industry: 'asc' }, { slug: 'asc' }],
      select: {
        id: true,
        industry: true,
        slug: true,
        nameVi: true,
        nameEn: true,
        levels: true,
        criteria: {
          // Tiêu chí vòng code chỉ dùng khi chấm buổi CODE; màn chọn buổi hiện tiêu chí của buổi hỏi đáp.
          // FR-21: tiêu chí đã tắt không hiện.
          where: { appliesTo: { in: ['ALL', 'VERBAL'] }, active: true },
          orderBy: { sortOrder: 'asc' },
          select: { key: true, nameVi: true, nameEn: true, description: true },
        },
      },
    });
  }
}
