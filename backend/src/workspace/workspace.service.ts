import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { recordAdminAction } from '../audit/audit-log.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateWorkspaceDto } from './workspace.dto.js';

/** Bảng chỉ có đúng dòng này (CHECK trong migration cai_dat_phong_van). */
export const WORKSPACE_ID = '00000000-0000-4000-8000-000000000001';
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export interface WorkspaceDto {
  name: string;
  emailDomain: string | null;
  language: string;
  retentionDays: number;
  /** null = chưa có logo. Dùng làm phiên bản ảnh để trình duyệt không giữ logo cũ. */
  logoUpdatedAt: Date | null;
}

const SELECT = { name: true, emailDomain: true, language: true, retentionDays: true, logoUpdatedAt: true } as const;

/** Đuôi file và Content-Type do người gửi khai nên không tin được: nhìn byte đầu và khối IHDR. */
export function isPng(b: Buffer): boolean {
  return b.length > 33 && b.subarray(0, 8).equals(PNG_SIGNATURE) && b.toString('latin1', 12, 16) === 'IHDR';
}

@Injectable()
export class WorkspaceService {
  constructor(private readonly prisma: PrismaService) {}

  get(): Promise<WorkspaceDto> {
    return this.prisma.workspaceSettings.findUniqueOrThrow({ where: { id: WORKSPACE_ID }, select: SELECT });
  }

  update(adminId: string, dto: UpdateWorkspaceDto): Promise<WorkspaceDto> {
    const { emailDomain, ...rest } = dto;
    return this.save(adminId, { ...rest, ...(emailDomain === undefined ? {} : { emailDomain: emailDomain || null }) });
  }

  setLogo(adminId: string, file: Buffer | undefined): Promise<WorkspaceDto> {
    if (!file) throw new BadRequestException('Chưa chọn file logo.');
    if (!isPng(file)) throw new BadRequestException('Logo phải là ảnh PNG.');
    return this.save(adminId, { logo: new Uint8Array(file), logoUpdatedAt: new Date() });
  }

  removeLogo(adminId: string): Promise<WorkspaceDto> {
    return this.save(adminId, { logo: null, logoUpdatedAt: null });
  }

  async logo(): Promise<Uint8Array> {
    const row = await this.prisma.workspaceSettings.findUnique({ where: { id: WORKSPACE_ID }, select: { logo: true } });
    if (!row?.logo) throw new NotFoundException('Chưa có logo.');
    return row.logo;
  }

  private save(
    adminId: string,
    data: Omit<UpdateWorkspaceDto, 'emailDomain'> & { emailDomain?: string | null; logo?: Uint8Array<ArrayBuffer> | null; logoUpdatedAt?: Date | null },
  ): Promise<WorkspaceDto> {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.workspaceSettings.update({ where: { id: WORKSPACE_ID }, data: { ...data, updatedById: adminId }, select: SELECT });
      await recordAdminAction(tx, { actorId: adminId, action: 'WORKSPACE_UPDATE', targetType: 'WORKSPACE', targetId: WORKSPACE_ID });
      return row;
    });
  }
}
