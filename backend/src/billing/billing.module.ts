import { Module } from '@nestjs/common';
import { BillingController } from './billing.controller.js';
import { BillingService } from './billing.service.js';
import { createPaymentProvider, PAYMENT_PROVIDER } from './payment-provider.js';

/** Spec goi-tra-phi: gói trả phí, đơn thanh toán payOS. */
@Module({
  controllers: [BillingController],
  providers: [BillingService, { provide: PAYMENT_PROVIDER, useFactory: () => createPaymentProvider(process.env) }],
  exports: [BillingService],
})
export class BillingModule {}
