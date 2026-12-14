import { Controller, Get } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface TrackDto {
  id: string;
  industry: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  levels: string[];
  criteria: { key: string; nameVi: string; nameEn: string; description: string }[];
}

/** Danh sách vị trí luyện tập đang bật (dữ liệu cấu hình, xem prisma/seed.ts). */
@Controller('tracks')
export class TracksController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(): Promise<TrackDto[]> {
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
          orderBy: { sortOrder: 'asc' },
          select: { key: true, nameVi: true, nameEn: true, description: true },
        },
      },
    });
  }
}
