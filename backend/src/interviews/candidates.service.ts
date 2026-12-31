import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plain } from '../common/plain-text.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { dayRange } from './day-range.js';
import type { CandidateQueryDto, CreateCandidateDto, UpdateCandidateDto } from './interviews.dto.js';

export const CANDIDATE_PAGE_SIZE = 20;

const INCLUDE = {
  _count: { select: { interviews: true } },
  interviews: { orderBy: { startsAt: 'desc' }, take: 1, select: { id: true, startsAt: true } },
} satisfies Prisma.CandidateInclude;
type Row = Prisma.CandidateGetPayload<{ include: typeof INCLUDE }>;

export interface CandidateView {
  id: string;
  name: string;
  email: string;
  position: string;
  yearsExperience: number | null;
  skills: string[];
  note: string | null;
  interviewCount: number;
  /** Buổi có giờ muộn nhất (có thể ở tương lai). */
  lastInterview: { id: string; startsAt: Date } | null;
}
export interface CandidatePage {
  items: CandidateView[];
  total: number;
  /** Mọi vị trí đang có, cho ô lọc. */
  positions: string[];
}

const view = (c: Row): CandidateView => ({
  id: c.id,
  name: c.name,
  email: c.email,
  position: c.position,
  yearsExperience: c.yearsExperience,
  skills: c.skills,
  note: c.note,
  interviewCount: c._count.interviews,
  lastInterview: c.interviews[0] ?? null,
});

export const candidateSearchText = (name: string, email: string) => plain(`${name} ${email}`);

/** Spec khong-gian-phong-van-vien: ứng viên dùng chung cho cả nhóm phỏng vấn viên. */
@Injectable()
export class CandidatesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(q: CandidateQueryDto): Promise<CandidatePage> {
    const range = dayRange(q.from, q.to);
    const where: Prisma.CandidateWhereInput = {
      ...(q.q ? { searchText: { contains: plain(q.q) } } : {}),
      ...(q.position ? { position: q.position } : {}),
      ...(range ? { interviews: { some: { startsAt: range } } } : {}),
    };
    const [rows, total, positions] = await Promise.all([
      this.prisma.candidate.findMany({
        where,
        include: INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: CANDIDATE_PAGE_SIZE,
        skip: ((q.page ?? 1) - 1) * CANDIDATE_PAGE_SIZE,
      }),
      this.prisma.candidate.count({ where }),
      this.prisma.candidate.findMany({ distinct: ['position'], select: { position: true }, orderBy: { position: 'asc' } }),
    ]);
    return { items: rows.map(view), total, positions: positions.map((p) => p.position) };
  }

  create(userId: string, dto: CreateCandidateDto): Promise<CandidateView> {
    return this.unique(() =>
      this.prisma.candidate.create({
        data: {
          name: dto.name,
          email: dto.email,
          position: dto.position,
          yearsExperience: dto.yearsExperience,
          skills: dto.skills,
          note: dto.note || null,
          searchText: candidateSearchText(dto.name, dto.email),
          createdById: userId,
        },
        include: INCLUDE,
      }),
    );
  }

  update(id: string, dto: Partial<UpdateCandidateDto>): Promise<CandidateView> {
    return this.unique(() =>
      this.prisma.$transaction(async (tx) => {
        // Khóa dòng: hai người sửa cùng lúc thì search_text vẫn khớp tên và email sau cùng.
        await tx.$queryRaw`SELECT id FROM candidates WHERE id = ${id}::uuid FOR UPDATE`;
        const old = await tx.candidate.findUnique({ where: { id }, select: { name: true, email: true } });
        if (!old) throw this.missing();
        return tx.candidate.update({
          where: { id },
          data: {
            ...dto,
            ...(dto.note === undefined ? {} : { note: dto.note || null }),
            searchText: candidateSearchText(dto.name ?? old.name, dto.email ?? old.email),
          },
          include: INCLUDE,
        });
      }),
    );
  }

  /** Xóa hẳn: buổi, người tham gia, đề đã chọn và lời mời xóa theo (ON DELETE CASCADE). */
  async remove(id: string): Promise<void> {
    const { count } = await this.prisma.candidate.deleteMany({ where: { id } });
    if (count === 0) throw this.missing();
  }

  private async unique(work: () => Promise<Row>): Promise<CandidateView> {
    try {
      return view(await work());
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Đã có ứng viên dùng email này.');
      throw e;
    }
  }

  private missing = () => new NotFoundException('Không tìm thấy ứng viên.');
}
