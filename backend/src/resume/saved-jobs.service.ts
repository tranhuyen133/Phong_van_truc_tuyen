import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SaveJobDto } from './saved-job.dto.js';

export const MAX_SAVED_JOBS = 10;

export interface SavedJobView {
  id: string;
  title: string;
  company: string | null;
  jdText: string;
  updatedAt: Date;
  /** Số CV đang gắn JD này. */
  resumeCount: number;
}

const SELECT = { id: true, title: true, company: true, jdText: true, updatedAt: true, _count: { select: { resumes: true } } } as const;

function toView({ _count, ...row }: Omit<SavedJobView, 'resumeCount'> & { _count: { resumes: number } }): SavedJobView {
  return { ...row, resumeCount: _count.resumes };
}

const dataOf = (dto: SaveJobDto) => ({ title: dto.title, company: dto.company || null, jdText: dto.jdText });

/** Spec cv-day-du: JD đã lưu của người tìm việc. Mọi truy vấn lọc theo người đang đăng nhập. */
@Injectable()
export class SavedJobsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<SavedJobView[]> {
    const rows = await this.prisma.savedJob.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, select: SELECT });
    return rows.map(toView);
  }

  async create(userId: string, dto: SaveJobDto): Promise<SavedJobView> {
    if ((await this.prisma.savedJob.count({ where: { userId } })) >= MAX_SAVED_JOBS) {
      throw new ConflictException(`Bạn đã lưu ${MAX_SAVED_JOBS} mô tả công việc. Xóa bớt một mục trước khi thêm.`);
    }
    return toView(await this.prisma.savedJob.create({ data: { userId, ...dataOf(dto) }, select: SELECT }));
  }

  async update(userId: string, id: string, dto: SaveJobDto): Promise<SavedJobView> {
    const { count } = await this.prisma.savedJob.updateMany({ where: { id, userId }, data: dataOf(dto) });
    const row = count > 0 ? await this.prisma.savedJob.findFirst({ where: { id, userId }, select: SELECT }) : null;
    if (!row) throw new NotFoundException('Không tìm thấy mô tả công việc.');
    return toView(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.savedJob.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('Không tìm thấy mô tả công việc.');
  }
}
