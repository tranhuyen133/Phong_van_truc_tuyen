import { Module } from '@nestjs/common';
import { InviteLimiter } from '../workspace/invite-limiter.js';
import { CandidatesService } from './candidates.service.js';
import { InterviewsController } from './interviews.controller.js';
import { InterviewsService } from './interviews.service.js';
import { InvitesController } from './invites.controller.js';

/** Ứng viên, buổi phỏng vấn và lời mời (specs/khong-gian-phong-van-vien, giai đoạn 2). */
@Module({
  controllers: [InterviewsController, InvitesController],
  providers: [InterviewsService, CandidatesService, InviteLimiter],
  exports: [InterviewsService],
})
export class InterviewsModule {}
