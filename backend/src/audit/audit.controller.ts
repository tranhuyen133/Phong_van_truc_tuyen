import { Controller, Get, Header, Query, StreamableFile } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { AuditFilterDto, AuditLogQueryDto } from './audit.dto.js';
import { AuditService, type AuditActor, type AuditLogPage } from './audit.service.js';

/** FR-46: chỉ ADMIN, chỉ đọc. Không có route sửa hay xóa. */
@Roles('ADMIN')
@Controller('admin/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@Query() q: AuditLogQueryDto): Promise<AuditLogPage> {
    return this.audit.list(q);
  }

  @Get('actors')
  actors(): Promise<AuditActor[]> {
    return this.audit.actors();
  }

  /** Tải file CSV; bản thân việc xuất cũng được ghi nhật ký. */
  @Get('export')
  @Header('Cache-Control', 'no-store')
  async export(@CurrentUser() user: AuthUser, @Query() q: AuditFilterDto): Promise<StreamableFile> {
    const { filename, content } = await this.audit.exportCsv(user.id, q);
    return new StreamableFile(Buffer.from(content, 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
