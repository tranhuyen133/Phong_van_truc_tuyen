import { Module } from '@nestjs/common';
import { QuestionAdminModule } from '../question-admin/question-admin.module.js';
import { InterviewerAdminController } from './interviewer-admin.controller.js';
import { InterviewerAdminService } from './interviewer-admin.service.js';
import { InterviewerQuestionsController } from './interviewer-questions.controller.js';

/** Không gian phỏng vấn viên (specs/khong-gian-phong-van-vien). Dùng chung lõi soạn đề với trang quản trị. */
@Module({
  imports: [QuestionAdminModule],
  controllers: [InterviewerAdminController, InterviewerQuestionsController],
  providers: [InterviewerAdminService],
})
export class InterviewerModule {}
