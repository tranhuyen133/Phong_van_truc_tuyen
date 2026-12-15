import { Module } from '@nestjs/common';
import { BillingAdminController } from './billing-admin.controller.js';
import { BillingController } from './billing.controller.js';
import { BILLING_ENV, BillingScheduler } from './billing.scheduler.js';
import { BillingService } from './billing.service.js';
import { createPaymentProvider, PAYMENT_PROVIDER } from './payment-provider.js';

/** Spec goi-tra-phi: gói trả phí, đơn thanh toán payOS, quản trị, việc định kỳ. */
@Module({
  controllers: [BillingController, BillingAdminController],
  providers: [
    BillingService,
    BillingScheduler,
    { provide: PAYMENT_PROVIDER, useFactory: () => createPaymentProvider(process.env) },
    { provide: BILLING_ENV, useFactory: () => process.env },
  ],
  exports: [BillingService],
})
export class BillingModule {}
