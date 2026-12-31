import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type CriterionScope } from '@prisma/client';
import { recordAdminAction } from '../audit/audit-log.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateCriterionDto, CreateTrackDto, UpdateCriterionDto, UpdateTrackDto } from './track-admin.dto.js';

/** Luật bật vị trí (spec quan-tri-cau-hinh, câu hỏi mở 2): chỉ tính tiêu chí hỏi đáp (ALL/VERBAL) đang bật. */
export const MIN_ACTIVE_CRITERIA = 3;
export const MAX_ACTIVE_CRITERIA = 8;
const COUNTED: CriterionScope[] = ['ALL', 'VERBAL'];

export interface AdminCriterionDto {
  id: string;
  key: string;
  nameVi: string;
  nameEn: string;
  description: string;
  appliesTo: CriterionScope;
  sortOrder: number;
  active: boolean;
}

export interface AdminTrackDto {
  id: string;
  industry: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  levels: string[];
  active: boolean;
  interviewerBrief: string | null;
  sessionCount: number;
  criteria: AdminCriterionDto[];
}

const CRITERION_SELECT = {
  id: true,
  key: true,
  nameVi: true,
  nameEn: true,
  description: true,
  appliesTo: true,
  sortOrder: true,
  active: true,
} as const;

type Tx = Prisma.TransactionClient;

function duplicate(e: unknown, message: string): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException(message);
  throw e;
}

/**
 * FR-21: ADMIN thêm, sửa, bật/tắt vị trí và tiêu chí; không xóa hẳn (buổi cũ, nhận xét cũ, tiến bộ không hỏng).
 * Mọi thay đổi trên một vị trí khóa dòng vị trí (FOR UPDATE) nên luật 3/8 tiêu chí không bị hai yêu cầu đồng thời vượt qua.
 * Mỗi thao tác ghi một dòng nhật ký FR-46 trong cùng transaction.
 */
@Injectable()
export class TrackAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<AdminTrackDto[]> {
    const rows = await this.prisma.interviewTrack.findMany({
      orderBy: [{ industry: 'asc' }, { slug: 'asc' }],
      include: { criteria: { orderBy: { sortOrder: 'asc' }, select: CRITERION_SELECT }, _count: { select: { sessions: true } } },
    });
    return rows.map(({ _count, ...t }) => ({ ...t, sessionCount: _count.sessions }));
  }

  async createTrack(adminId: string, dto: CreateTrackDto): Promise<AdminTrackDto> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Mặc định tắt cho tới khi có đủ tiêu chí.
        const t = await tx.interviewTrack.create({
          data: {
            industry: dto.industry,
            slug: dto.slug,
            nameVi: dto.nameVi,
            nameEn: dto.nameEn,
            levels: dto.levels,
            interviewerBrief: dto.interviewerBrief ?? null,
            active: false,
          },
        });
        await recordAdminAction(tx, { actorId: adminId, action: 'TRACK_CREATE', targetType: 'TRACK', targetId: t.id });
        return this.detail(tx, t.id);
      });
    } catch (e) {
      duplicate(e, 'Ngành này đã có vị trí cùng mã.');
    }
  }

  async updateTrack(adminId: string, id: string, dto: UpdateTrackDto): Promise<AdminTrackDto> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockTrack(tx, id);
      if (dto.active === true && (await this.countActive(tx, id)) < MIN_ACTIVE_CRITERIA) {
        throw new BadRequestException(`Cần ít nhất ${MIN_ACTIVE_CRITERIA} tiêu chí hỏi đáp đang bật để bật vị trí.`);
      }
      await tx.interviewTrack.update({ where: { id }, data: dto });
      await recordAdminAction(tx, { actorId: adminId, action: 'TRACK_UPDATE', targetType: 'TRACK', targetId: id });
      return this.detail(tx, id);
    });
  }

  async createCriterion(adminId: string, trackId: string, dto: CreateCriterionDto): Promise<AdminCriterionDto> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.lockTrack(tx, trackId);
        // Báo trùng mã trước luật số lượng: thông báo đúng nguyên nhân hơn.
        if (await tx.rubricCriterion.findUnique({ where: { trackId_key: { trackId, key: dto.key } }, select: { id: true } })) {
          throw new ConflictException('Vị trí này đã có tiêu chí cùng mã.');
        }
        const active = dto.active ?? true;
        if (active && COUNTED.includes(dto.appliesTo) && (await this.countActive(tx, trackId)) >= MAX_ACTIVE_CRITERIA) {
          throw new BadRequestException(`Mỗi vị trí tối đa ${MAX_ACTIVE_CRITERIA} tiêu chí hỏi đáp đang bật.`);
        }
        const last = await tx.rubricCriterion.aggregate({ where: { trackId }, _max: { sortOrder: true } });
        const c = await tx.rubricCriterion.create({
          data: {
            trackId,
            key: dto.key,
            nameVi: dto.nameVi,
            nameEn: dto.nameEn,
            description: dto.description,
            appliesTo: dto.appliesTo,
            active,
            sortOrder: (last._max.sortOrder ?? -1) + 1,
          },
          select: CRITERION_SELECT,
        });
        await recordAdminAction(tx, { actorId: adminId, action: 'CRITERION_CREATE', targetType: 'CRITERION', targetId: c.id });
        return c;
      });
    } catch (e) {
      duplicate(e, 'Vị trí này đã có tiêu chí cùng mã.');
    }
  }

  async updateCriterion(adminId: string, trackId: string, id: string, dto: UpdateCriterionDto): Promise<AdminCriterionDto> {
    return this.prisma.$transaction(async (tx) => {
      const track = await this.lockTrack(tx, trackId);
      const c = await tx.rubricCriterion.findFirst({ where: { id, trackId } });
      if (!c) throw new NotFoundException('Không tìm thấy tiêu chí.');
      if (COUNTED.includes(c.appliesTo) && dto.active !== undefined && dto.active !== c.active) {
        const count = await this.countActive(tx, trackId);
        if (dto.active && count >= MAX_ACTIVE_CRITERIA) {
          throw new BadRequestException(`Mỗi vị trí tối đa ${MAX_ACTIVE_CRITERIA} tiêu chí hỏi đáp đang bật.`);
        }
        if (!dto.active && track.active && count - 1 < MIN_ACTIVE_CRITERIA) {
          throw new BadRequestException(`Vị trí đang bật cần ít nhất ${MIN_ACTIVE_CRITERIA} tiêu chí hỏi đáp; tắt vị trí trước.`);
        }
      }
      const updated = await tx.rubricCriterion.update({ where: { id }, data: dto, select: CRITERION_SELECT });
      await recordAdminAction(tx, { actorId: adminId, action: 'CRITERION_UPDATE', targetType: 'CRITERION', targetId: id });
      return updated;
    });
  }

  /** `ids` phải đúng đủ mọi tiêu chí của vị trí, không trùng. */
  async reorder(adminId: string, trackId: string, ids: string[]): Promise<AdminTrackDto> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockTrack(tx, trackId);
      const current = await tx.rubricCriterion.findMany({ where: { trackId }, select: { id: true } });
      const have = new Set(current.map((c) => c.id));
      if (new Set(ids).size !== ids.length || ids.length !== have.size || ids.some((x) => !have.has(x))) {
        throw new BadRequestException('Danh sách phải có đủ mọi tiêu chí của vị trí, mỗi tiêu chí một lần.');
      }
      for (const [i, id] of ids.entries()) await tx.rubricCriterion.update({ where: { id }, data: { sortOrder: i } });
      await recordAdminAction(tx, { actorId: adminId, action: 'CRITERIA_REORDER', targetType: 'TRACK', targetId: trackId });
      return this.detail(tx, trackId);
    });
  }

  private async lockTrack(tx: Tx, id: string): Promise<{ active: boolean }> {
    const rows = await tx.$queryRaw<{ active: boolean }[]>`SELECT active FROM interview_tracks WHERE id = ${id}::uuid FOR UPDATE`;
    if (rows.length === 0) throw new NotFoundException('Không tìm thấy vị trí.');
    return rows[0];
  }

  private countActive(tx: Tx, trackId: string): Promise<number> {
    return tx.rubricCriterion.count({ where: { trackId, active: true, appliesTo: { in: COUNTED } } });
  }

  private async detail(tx: Tx, id: string): Promise<AdminTrackDto> {
    const { _count, ...t } = await tx.interviewTrack.findUniqueOrThrow({
      where: { id },
      include: { criteria: { orderBy: { sortOrder: 'asc' }, select: CRITERION_SELECT }, _count: { select: { sessions: true } } },
    });
    return { ...t, sessionCount: _count.sessions };
  }
}
