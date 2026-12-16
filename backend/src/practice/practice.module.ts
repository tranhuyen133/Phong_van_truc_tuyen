import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module.js';
import { CodeRoundController } from '../code-round/code-round.controller.js';
import { CodeRoundService } from '../code-round/code-round.service.js';
import { CODE_RUNNER, createCodeRunner } from '../code-round/code-runner.js';
import { ConsentController } from './consent.controller.js';
import { PracticeController } from './practice.controller.js';
import { PracticeService } from './practice.service.js';
import { SessionLocks } from './session-locks.js';
import { TracksController } from './tracks.controller.js';

/** Vòng code nằm chung module để dùng chung một SessionLocks với lượt AI (một khóa mỗi buổi). */
@Module({
  imports: [BillingModule],
  controllers: [TracksController, ConsentController, PracticeController, CodeRoundController],
  providers: [
    PracticeService,
    SessionLocks,
    CodeRoundService,
    { provide: CODE_RUNNER, useFactory: () => createCodeRunner(process.env) },
  ],
  // FR-45: quản trị đề chạy thử đáp án mẫu bằng cùng runner.
  exports: [CODE_RUNNER],
})
export class PracticeModule {}
