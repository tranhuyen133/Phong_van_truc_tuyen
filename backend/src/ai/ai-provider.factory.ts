import Anthropic from '@anthropic-ai/sdk';
import { Logger } from '@nestjs/common';
import { requiresProductionConfig } from '../config/env-check.js';
import { AiProvider } from './ai.provider.js';
import type { AiConfig } from './ai.service.js';
import { AnthropicAiProvider } from './anthropic-ai.provider.js';
import { FakeAiProvider } from './fake-ai.provider.js';
import { GeminiAiProvider } from './gemini-ai.provider.js';

/**
 * Chọn nhà cung cấp AI theo biến môi trường. Khóa chỉ có khoảng trắng tính là thiếu.
 * Thiếu khóa: production ném lỗi (không bao giờ dùng AI giả cho người dùng thật); dev/test dùng FakeAiProvider và cảnh báo.
 * Lớp phòng thủ thứ hai cho đường không qua main.ts (e2e, seed); đường chính đã chặn ở config/env-check.ts.
 */
export function createAiProvider(env: NodeJS.ProcessEnv, config: AiConfig): AiProvider {
  const geminiKey = env.GEMINI_API_KEY?.trim();
  if (geminiKey && config.models.turn.startsWith('gemini-')) {
    return new GeminiAiProvider(geminiKey, config.models);
  }

  const apiKey = env.AI_API_KEY?.trim();
  if (!apiKey) {
    if (requiresProductionConfig(env)) {
      throw new Error('Thiếu biến môi trường AI_API_KEY: không dùng AI giả ở production.');
    }
    new Logger('AiModule').warn('Chưa có AI_API_KEY: đang dùng AI giả (FakeAiProvider).');
    return new FakeAiProvider();
  }
  // Lượt chấm: 60 giây, SDK tự thử lại 2 lần. Lượt hỏi stream ghi đè từng lời gọi (30 giây, không thử lại; spec Q4a).
  const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 2 });
  return new AnthropicAiProvider(
    {
      create: (params) => client.beta.messages.create(params),
      createStream: (params, options) => client.beta.messages.create(params, options),
    },
    config.models,
  );
}
