import Anthropic from '@anthropic-ai/sdk';
import { Global, Logger, Module } from '@nestjs/common';
import { AiProvider } from './ai.provider.js';
import { AI_CONFIG, AiService, type AiConfig } from './ai.service.js';
import { AnthropicAiProvider } from './anthropic-ai.provider.js';
import { BUDGET_ALERT_CONFIG, BudgetAlertService, type BudgetAlertConfig } from './budget-alert.service.js';
import { FakeAiProvider } from './fake-ai.provider.js';

/** Bảng giá USD/1M token. Đổi giá hoặc thêm model: sửa ở đây. */
const PRICES: AiConfig['prices'] = {
  'claude-sonnet-5-5': { inputPerMTok: 2, outputPerMTok: 10 },
  // Model dự phòng có thể trả lời khi Sonnet 5.5 từ chối.
  'claude-sonnet-5': { inputPerMTok: 2, outputPerMTok: 10 },
  'claude-haiku-5-5': { inputPerMTok: 0.1, outputPerMTok: 0.5 },
  'claude-opus-5-5': { inputPerMTok: 4, outputPerMTok: 20 },
  fake: { inputPerMTok: 0, outputPerMTok: 0 },
};

@Global()
@Module({
  providers: [
    {
      provide: AI_CONFIG,
      useFactory: (): AiConfig => ({
        model: process.env.AI_MODEL ?? 'claude-sonnet-5-5',
        monthlyBudgetUsd: Number(process.env.AI_MONTHLY_BUDGET_USD ?? 20),
        prices: PRICES,
      }),
    },
    {
      provide: AiProvider,
      inject: [AI_CONFIG],
      useFactory: (config: AiConfig): AiProvider => {
        const apiKey = process.env.AI_API_KEY;
        if (!apiKey) {
          new Logger('AiModule').warn('Chưa có AI_API_KEY: đang dùng AI giả (FakeAiProvider).');
          return new FakeAiProvider();
        }
        // Lượt hỏi có người đang chờ: hết 60 giây thì báo lỗi để người dùng bấm "Thử lại".
        const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 2 });
        return new AnthropicAiProvider(client.beta.messages, config.model);
      },
    },
    AiService,
    {
      provide: BUDGET_ALERT_CONFIG,
      inject: [AI_CONFIG],
      useFactory: (ai: AiConfig): BudgetAlertConfig => ({
        monthlyBudgetUsd: ai.monthlyBudgetUsd,
        adminEmail: process.env.ADMIN_ALERT_EMAIL?.trim() || null,
      }),
    },
    BudgetAlertService,
  ],
  // BudgetAlertService chỉ dùng trong module này (AiService gọi), không export.
  exports: [AiService],
})
export class AiModule {}
