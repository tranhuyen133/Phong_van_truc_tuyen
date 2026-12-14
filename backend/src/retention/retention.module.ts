import { Module } from '@nestjs/common';
import { RetentionService } from './retention.service.js';

/** Xóa dữ liệu quá hạn (FR-15, spec don-dep-huong-cu mục 5). PrismaModule là @Global. */
@Module({
  providers: [RetentionService],
  exports: [RetentionService],
})
export class RetentionModule {}
