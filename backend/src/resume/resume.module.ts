import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { ResumeReviewService } from './resume-review.service.js';
import { ResumeController } from './resume.controller.js';
import { ResumeService } from './resume.service.js';
import { ResumeUploadLimiter } from './resume-upload-limiter.js';

/** FR-38: tải CV và kiểm tra phần AI tách. AiService đến từ AiModule (toàn cục). */
@Module({
  imports: [BillingModule],
  controllers: [ResumeController],
  providers: [ResumeService, ResumeReviewService, { provide: ResumeUploadLimiter, useFactory: () => new ResumeUploadLimiter() }],
  exports: [ResumeService],
})
export class ResumeModule {}
