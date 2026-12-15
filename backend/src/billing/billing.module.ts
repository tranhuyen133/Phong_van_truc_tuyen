import { Module } from '@nestjs/common';
import { BillingService } from './billing.service.js';

/** Spec goi-tra-phi: gói trả phí, đơn thanh toán payOS. */
@Module({
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
