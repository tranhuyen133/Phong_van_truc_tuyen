import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { UsageQueryDto } from './admin.dto.js';
import { AdminService, type UsageDto } from './admin.service.js';

/** FR-20: chỉ ADMIN; không xem nội dung buổi của ai. */
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('usage')
  usage(@Query() q: UsageQueryDto): Promise<UsageDto> {
    return this.admin.usage(q.month);
  }
}
