import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { HealthController } from './health.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { MailModule } from './mail/mail.module.js';
import { AiModule } from './ai/ai.module.js';
import { PracticeModule } from './practice/practice.module.js';
import { ProgressModule } from './progress/progress.module.js';
import { RetentionModule } from './retention/retention.module.js';
import { AdminModule } from './admin/admin.module.js';
import { BillingModule } from './billing/billing.module.js';
import { ResumeModule } from './resume/resume.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { AuditModule } from './audit/audit.module.js';
import { TrackAdminModule } from './track-admin/track-admin.module.js';
import { QuestionAdminModule } from './question-admin/question-admin.module.js';
import { InterviewerModule } from './interviewer/interviewer.module.js';
import { InterviewsModule } from './interviews/interviews.module.js';
import { WorkspaceModule } from './workspace/workspace.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? '', // R1: rỗng = chưa liên kết, thư viện không gửi gì (không dùng khóa mẫu)
      appSecret: process.env.OBSERVE_APP_SECRET ?? '',
      serviceId: 'backend',
    }),
    PrismaModule,
    MailModule,
    AuthModule,
    AiModule,
    PracticeModule,
    ProgressModule,
    RetentionModule,
    AdminModule,
    BillingModule,
    ResumeModule,
    NotificationsModule,
    AuditModule,
    TrackAdminModule,
    QuestionAdminModule,
    InterviewerModule,
    InterviewsModule,
    WorkspaceModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService],
})
export class AppModule {}
