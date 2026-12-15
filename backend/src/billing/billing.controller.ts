import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { CurrentUser, Public, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { CreateOrderDto } from './billing.dto.js';
import { BillingService, type OrderDto, type OrderStatusDto, type PlanDto } from './billing.service.js';

/** Spec goi-tra-phi: gói, gói của tôi, đơn thanh toán. Đơn của người khác → 404. */
@Roles('JOB_SEEKER')
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Public()
  @Get('plans')
  plans(): Promise<{ purchasable: boolean; plans: PlanDto[] }> {
    return this.billing.plans();
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<{ plan: string; proUntil: string | null; orders: OrderDto[] }> {
    return this.billing.me(user.id);
  }

  @Post('orders')
  createOrder(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto): Promise<OrderDto & { checkoutUrl: string }> {
    return this.billing.createOrder(user.id, dto.planCode);
  }

  @Get('orders/:orderCode')
  order(@CurrentUser() user: AuthUser, @Param('orderCode') orderCode: string): Promise<OrderStatusDto> {
    return this.billing.order(user.id, orderCode);
  }

  @Post('orders/:orderCode/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(@CurrentUser() user: AuthUser, @Param('orderCode') orderCode: string): Promise<OrderStatusDto> {
    return this.billing.cancel(user.id, orderCode);
  }

  /** payOS gọi khi có giao dịch. Không dùng JWT: xác thực bằng chữ ký checksum key. Trả 2xx để payOS biết đã nhận. */
  @Public()
  @Post('payos/webhook')
  @HttpCode(HttpStatus.OK)
  async webhook(@Body() body: unknown): Promise<{ success: true }> {
    await this.billing.handleWebhook(body);
    return { success: true };
  }

  /** Chỉ khi dùng nhà cung cấp giả (dev/test): trang thanh toán giả gọi để mô phỏng đã trả tiền. */
  @Post('fake/pay/:orderCode')
  @HttpCode(HttpStatus.OK)
  fakePay(@CurrentUser() user: AuthUser, @Param('orderCode') orderCode: string): Promise<OrderStatusDto> {
    return this.billing.fakePay(user.id, orderCode);
  }
}
