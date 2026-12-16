import { Module } from '@nestjs/common';
import { AuditController } from './audit.controller.js';
import { AuditService } from './audit.service.js';

/** FR-46: trang xem nhật ký. Việc ghi dùng hàm `recordAdminAction` trong transaction của từng thao tác. */
@Module({ controllers: [AuditController], providers: [AuditService] })
export class AuditModule {}
