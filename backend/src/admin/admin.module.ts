import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminReportService } from './admin-report.service.js';
import { AdminService } from './admin.service.js';

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminReportService],
})
export class AdminModule {}
