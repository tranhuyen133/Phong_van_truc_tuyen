import { Module } from '@nestjs/common';
import { InviteLimiter } from './invite-limiter.js';
import { MembersService } from './members.service.js';
import { ScorecardsService } from './scorecards.service.js';
import { WorkspaceAdminController } from './workspace-admin.controller.js';
import { WorkspacePublicController } from './workspace-public.controller.js';
import { WorkspaceService } from './workspace.service.js';

/** Cài đặt không gian phỏng vấn (specs/cai-dat-phong-van). */
@Module({
  controllers: [WorkspaceAdminController, WorkspacePublicController],
  providers: [WorkspaceService, MembersService, ScorecardsService, InviteLimiter],
})
export class WorkspaceModule {}
