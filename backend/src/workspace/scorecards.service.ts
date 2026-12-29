import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type AdminAction } from '@prisma/client';
import { recordAdminAction } from '../audit/audit-log.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ScorecardTemplateDto } from './workspace.dto.js';

export const MAX_TEMPLATES = 20;
const NAME_MAX = 80;
/** Khóa chung cho mọi thao tác ghi mẫu: giữ "đúng một mẫu mặc định" khi có nhiều yêu cầu cùng lúc. */
const LOCK_KEY = 72_616_001;

export interface ScorecardTemplateView {
  id: string;
  name: string;
  isDefault: boolean;
  criteria: { name: string; required: boolean; levels: string[] }[];
}

const INCLUDE = { criteria: { orderBy: { position: 'asc' as const } } };
type Row = Prisma.ScorecardTemplateGetPayload<{ include: typeof INCLUDE }>;
type Tx = Prisma.TransactionClient;

const view = (t: Row): ScorecardTemplateView => ({
  id: t.id,
  name: t.name,
  isDefault: t.isDefault,
  criteria: t.criteria.map((c) => ({ name: c.name, required: c.required, levels: [c.level1, c.level2, c.level3, c.level4] })),
});

const rows = (criteria: ScorecardTemplateDto['criteria']) =>
  criteria.map((c, position) => ({
    position,
    name: c.name,
    required: c.required,
    level1: c.levels[0],
    level2: c.levels[1],
    level3: c.levels[2],
    level4: c.levels[3],
  }));

/** Spec cai-dat-phong-van: mẫu phiếu chấm dùng chung, thang 1–4. */
@Injectable()
export class ScorecardsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<ScorecardTemplateView[]> {
    const all = await this.prisma.scorecardTemplate.findMany({ include: INCLUDE, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }, { name: 'asc' }] });
    return all.map(view);
  }

  create(adminId: string, dto: ScorecardTemplateDto): Promise<ScorecardTemplateView> {
    this.check(dto);
    return this.write(adminId, 'SCORECARD_CREATE', async (tx) => {
      await this.room(tx);
      return tx.scorecardTemplate.create({ data: { name: dto.name, criteria: { create: rows(dto.criteria) } }, include: INCLUDE });
    });
  }

  replace(adminId: string, id: string, dto: ScorecardTemplateDto): Promise<ScorecardTemplateView> {
    this.check(dto);
    return this.write(adminId, 'SCORECARD_UPDATE', async (tx) => {
      await this.find(tx, id);
      await tx.scorecardCriterion.deleteMany({ where: { templateId: id } });
      return tx.scorecardTemplate.update({ where: { id }, data: { name: dto.name, criteria: { create: rows(dto.criteria) } }, include: INCLUDE });
    });
  }

  duplicate(adminId: string, id: string): Promise<ScorecardTemplateView> {
    return this.write(adminId, 'SCORECARD_CREATE', async (tx) => {
      const source = view(await this.find(tx, id));
      await this.room(tx);
      const used = new Set((await tx.scorecardTemplate.findMany({ select: { name: true } })).map((t) => t.name));
      let name = '';
      for (let n = 1; !name || used.has(name); n++) {
        const suffix = n === 1 ? ' (bản sao)' : ` (bản sao ${n})`;
        name = source.name.slice(0, NAME_MAX - suffix.length) + suffix;
      }
      return tx.scorecardTemplate.create({ data: { name, criteria: { create: rows(source.criteria) } }, include: INCLUDE });
    });
  }

  setDefault(adminId: string, id: string): Promise<ScorecardTemplateView> {
    return this.write(adminId, 'SCORECARD_UPDATE', async (tx) => {
      await this.find(tx, id);
      await tx.scorecardTemplate.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
      return tx.scorecardTemplate.update({ where: { id }, data: { isDefault: true }, include: INCLUDE });
    });
  }

  async remove(adminId: string, id: string): Promise<void> {
    await this.write(adminId, 'SCORECARD_DELETE', async (tx) => {
      const t = await this.find(tx, id);
      if (t.isDefault) throw new ConflictException('Không xóa được mẫu mặc định. Hãy đặt mẫu khác làm mặc định trước.');
      await tx.scorecardTemplate.delete({ where: { id } });
      return t;
    });
  }

  private check(dto: ScorecardTemplateDto): void {
    if (!dto.criteria.some((c) => c.required)) throw new BadRequestException('Cần ít nhất một tiêu chí bắt buộc.');
    const names = new Set(dto.criteria.map((c) => c.name.toLowerCase()));
    if (names.size < dto.criteria.length) throw new BadRequestException('Hai tiêu chí không được trùng tên.');
  }

  private async find(tx: Tx, id: string): Promise<Row> {
    const t = await tx.scorecardTemplate.findUnique({ where: { id }, include: INCLUDE });
    if (!t) throw new NotFoundException('Không tìm thấy mẫu phiếu chấm.');
    return t;
  }

  private async room(tx: Tx): Promise<void> {
    if ((await tx.scorecardTemplate.count()) >= MAX_TEMPLATES) throw new ConflictException(`Tối đa ${MAX_TEMPLATES} mẫu. Hãy xóa bớt mẫu không dùng.`);
  }

  private async write(adminId: string, action: AdminAction, work: (tx: Tx) => Promise<Row>): Promise<ScorecardTemplateView> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${LOCK_KEY})`;
        const row = await work(tx);
        await recordAdminAction(tx, { actorId: adminId, action, targetType: 'SCORECARD', targetId: row.id });
        return view(row);
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Đã có mẫu trùng tên.');
      throw e;
    }
  }
}
