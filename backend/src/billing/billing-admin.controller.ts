import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { AdminGrantDto, AdminOrdersQueryDto } from './billing.dto.js';
import { BillingService, type AdminOrdersDto } from './billing.service.js';

/** Spec goi-tra-phi: quản trị đơn, doanh thu, cấp Pro tay. Chỉ ADMIN; không trả email, tên người mua (NFR-14). */
@Roles('ADMIN')
@Controller('admin/billing')
export class BillingAdminController {
  constructor(private readonly billing: BillingService) {}

  @Get('orders')
  orders(@Query() q: AdminOrdersQueryDto): Promise<AdminOrdersDto> {
    return this.billing.adminOrders(q.month, q.status);
  }

  @Post('grants')
  grant(@CurrentUser() admin: AuthUser, @Body() dto: AdminGrantDto): Promise<{ proUntil: string }> {
    return this.billing.adminGrant(admin.id, dto.email, dto.days, dto.reason);
  }
}
