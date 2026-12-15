import { Logger } from '@nestjs/common';
import type { MockInstance } from 'vitest';
import { createAiProvider } from './ai-provider.factory.js';
import type { AiConfig } from './ai.service.js';
import { AnthropicAiProvider } from './anthropic-ai.provider.js';
import { FakeAiProvider } from './fake-ai.provider.js';

const config: AiConfig = {
  models: { turn: 'claude-haiku-5-5', feedback: 'claude-sonnet-5-5' },
  monthlyBudgetUsd: 20,
  prices: {},
};

describe('createAiProvider', () => {
  let warn: MockInstance<Logger['warn']>;
  beforeEach(() => {
    warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  const warnedFake = () => warn.mock.calls.some((args) => args.some((a) => String(a).includes('AI giả')));

  it('8. production không có AI_API_KEY → ném lỗi có AI_API_KEY, không WARN "AI giả"', () => {
    expect(() => createAiProvider({ NODE_ENV: 'production' }, config)).toThrow(/AI_API_KEY/);
    expect(warnedFake()).toBe(false);
  });

  it('9. production, AI_API_KEY chỉ có khoảng trắng → cũng ném lỗi', () => {
    expect(() => createAiProvider({ NODE_ENV: 'production', AI_API_KEY: '   ' }, config)).toThrow(/AI_API_KEY/);
    expect(warnedFake()).toBe(false);
  });

  it('9b. NODE_ENV production có khoảng trắng hai đầu vẫn là production (khớp env-check) → ném lỗi', () => {
    expect(() => createAiProvider({ NODE_ENV: ' production ' }, config)).toThrow(/AI_API_KEY/);
  });

  it('9c. NODE_ENV sai chính tả (Production, prod) không khóa → ném lỗi, không dùng AI giả (đóng an toàn, dùng nodeEnvOf chung)', () => {
    for (const nodeEnv of ['Production', 'prod']) {
      expect(() => createAiProvider({ NODE_ENV: nodeEnv }, config), nodeEnv).toThrow(/AI_API_KEY/);
    }
  });

  it('10. development / test không có khóa → FakeAiProvider và WARN một lần như cũ', () => {
    for (const env of [{ NODE_ENV: 'development' }, { NODE_ENV: 'test' }, { NODE_ENV: 'test', AI_API_KEY: '  ' }]) {
      warn.mockClear();
      expect(createAiProvider(env, config)).toBeInstanceOf(FakeAiProvider);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warnedFake()).toBe(true);
    }
  });

  it('11. production có khóa → AnthropicAiProvider (không gọi mạng), không WARN', () => {
    expect(createAiProvider({ NODE_ENV: 'production', AI_API_KEY: 'sk-gia' }, config)).toBeInstanceOf(AnthropicAiProvider);
    expect(warn).not.toHaveBeenCalled();
  });
});
