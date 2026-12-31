import { Module } from '@nestjs/common';
import { PracticeModule } from '../practice/practice.module.js';
import { QuestionAdminController } from './question-admin.controller.js';
import { QuestionAdminService } from './question-admin.service.js';

/** FR-45: quản trị đề vòng code; dùng runner của PracticeModule để chạy thử đáp án mẫu. */
@Module({ imports: [PracticeModule], controllers: [QuestionAdminController], providers: [QuestionAdminService], exports: [QuestionAdminService] })
export class QuestionAdminModule {}
