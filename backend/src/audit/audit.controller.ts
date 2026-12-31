import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { AuditLogQueryDto } from './audit.dto.js';
import { AuditService, type AuditLogPage } from './audit.service.js';

/** FR-46: chỉ ADMIN, chỉ đọc. Không có route sửa hay xóa. */
@Roles('ADMIN')
@Controller('admin/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  list(@Query() q: AuditLogQueryDto): Promise<AuditLogPage> {
    return this.audit.list(q);
  }
}
