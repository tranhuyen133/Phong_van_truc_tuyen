import { Global, Module } from '@nestjs/common';
import { createAiProvider } from './ai-provider.factory.js';
import { AiProvider } from './ai.provider.js';
import { aiConfigFromEnv, type AiConfig } from './ai-config.js';
import { AI_CONFIG, AiService } from './ai.service.js';
import { BUDGET_ALERT_CONFIG, budgetAlertConfig, BudgetAlertService, type BudgetAlertConfig } from './budget-alert.service.js';

// Bảng giá và model (AI_MODEL_TURN, AI_MODEL_FEEDBACK) nằm ở ai-config.ts.

@Global()
@Module({
  providers: [
    {
      provide: AI_CONFIG,
      useFactory: (): AiConfig => aiConfigFromEnv(process.env),
    },
    {
      provide: AiProvider,
      inject: [AI_CONFIG],
      useFactory: (config: AiConfig): AiProvider => createAiProvider(process.env, config),
    },
    AiService,
    {
      provide: BUDGET_ALERT_CONFIG,
      inject: [AI_CONFIG],
      useFactory: (ai: AiConfig): BudgetAlertConfig => budgetAlertConfig(process.env, ai.monthlyBudgetUsd),
    },
    BudgetAlertService,
  ],
  // BudgetAlertService chỉ dùng trong module này (AiService gọi), không export.
  // AI_CONFIG export cho trang quản trị (FR-20) đọc trần tháng.
  exports: [AiService, AI_CONFIG],
})
export class AiModule {}
