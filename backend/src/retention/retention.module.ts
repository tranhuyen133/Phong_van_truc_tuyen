import { Module } from '@nestjs/common';
import { RETENTION_ENV, RetentionScheduler } from './retention.scheduler.js';
import { RetentionService } from './retention.service.js';

/** Xóa dữ liệu quá hạn (FR-15, spec don-dep-huong-cu mục 5). PrismaModule là @Global. */
@Module({
  providers: [RetentionService, RetentionScheduler, { provide: RETENTION_ENV, useFactory: () => process.env }],
  exports: [RetentionService],
})
export class RetentionModule {}
