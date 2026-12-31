import { Module } from '@nestjs/common';
import { ResumeController } from './resume.controller.js';
import { ResumeService } from './resume.service.js';
import { ResumeUploadLimiter } from './resume-upload-limiter.js';

/** FR-38: tải CV và kiểm tra phần AI tách. AiService đến từ AiModule (toàn cục). */
@Module({
  controllers: [ResumeController],
  providers: [ResumeService, { provide: ResumeUploadLimiter, useFactory: () => new ResumeUploadLimiter() }],
  exports: [ResumeService],
})
export class ResumeModule {}
