import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { ReportQueryDto, UsageQueryDto } from './admin.dto.js';
import { AdminReportService, type ReportDto } from './admin-report.service.js';
import { AdminService, type UsageDto } from './admin.service.js';

/** FR-20: chỉ ADMIN; không xem nội dung buổi của ai. */
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly reports: AdminReportService,
  ) {}

  @Get('usage')
  usage(@Query() q: UsageQueryDto): Promise<UsageDto> {
    return this.admin.usage(q.month);
  }

  /** FR-47: số buổi, tỷ lệ hoàn thành, chi phí AI, người hoạt động theo ngày giờ VN. Chỉ số tổng. */
  @Get('report')
  report(@Query() q: ReportQueryDto): Promise<ReportDto> {
    return this.reports.report(q.from, q.to);
  }
}
