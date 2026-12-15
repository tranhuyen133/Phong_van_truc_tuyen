import {
  AI_PRICES,
  aiConfigFromEnv,
  DEFAULT_MODEL_FEEDBACK,
  DEFAULT_MODEL_TURN,
  parseAiEnabled,
  parseMonthlyBudgetUsd,
} from './ai-config.js';

// R3 (specs/chuan-bi-ra-mat): công tắc AI_ENABLED.
describe('parseAiEnabled / aiConfigFromEnv.enabled', () => {
  it('không đặt, rỗng, "true" (bỏ khoảng trắng) → bật; "false" → tắt', () => {
    expect(parseAiEnabled(undefined)).toBe(true);
    expect(parseAiEnabled('')).toBe(true);
    expect(parseAiEnabled(' true ')).toBe(true);
    expect(parseAiEnabled('false')).toBe(false);
  });

  it('giá trị khác (0, no, False, TRUE) → null (không hợp lệ)', () => {
    for (const v of ['0', 'no', 'False', 'TRUE', '1']) expect(parseAiEnabled(v)).toBeNull();
  });

  it('aiConfigFromEnv: mặc định bật; false → tắt; giá trị sai → coi như bật', () => {
    expect(aiConfigFromEnv({}).enabled).toBe(true);
    expect(aiConfigFromEnv({ AI_ENABLED: 'false' }).enabled).toBe(false);
    expect(aiConfigFromEnv({ AI_ENABLED: 'no' }).enabled).toBe(true);
  });
});

// FR-07 T1 (spec buoi-luyen-chu, NFR-05): hai biến model thay cho AI_MODEL.
describe('aiConfigFromEnv', () => {
  it('mặc định: lượt hỏi Haiku 5.5, lượt chấm Sonnet 5.5, trần 20 USD', () => {
    const c = aiConfigFromEnv({});
    expect(DEFAULT_MODEL_TURN).toBe('claude-haiku-5-5');
    expect(DEFAULT_MODEL_FEEDBACK).toBe('claude-sonnet-5-5');
    expect(c.models).toEqual({ turn: 'claude-haiku-5-5', feedback: 'claude-sonnet-5-5' });
    expect(c.monthlyBudgetUsd).toBe(20);
    expect(c.prices).toBe(AI_PRICES);
  });

  it('đọc AI_MODEL_TURN và AI_MODEL_FEEDBACK (bỏ khoảng trắng hai đầu)', () => {
    const c = aiConfigFromEnv({ AI_MODEL_TURN: ' claude-sonnet-5-5 ', AI_MODEL_FEEDBACK: 'claude-opus-5-5' });
    expect(c.models).toEqual({ turn: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5' });
  });

  it('biến rỗng hoặc chỉ có khoảng trắng → dùng mặc định', () => {
    expect(aiConfigFromEnv({ AI_MODEL_TURN: '', AI_MODEL_FEEDBACK: '   ' }).models).toEqual({
      turn: DEFAULT_MODEL_TURN,
      feedback: DEFAULT_MODEL_FEEDBACK,
    });
  });

  it('AI_MODEL cũ không còn được đọc', () => {
    expect(aiConfigFromEnv({ AI_MODEL: 'claude-opus-5-5' }).models).toEqual({
      turn: DEFAULT_MODEL_TURN,
      feedback: DEFAULT_MODEL_FEEDBACK,
    });
  });

  it('AI_MONTHLY_BUDGET_USD vẫn đọc như cũ', () => {
    expect(aiConfigFromEnv({ AI_MONTHLY_BUDGET_USD: '5' }).monthlyBudgetUsd).toBe(5);
  });

  // Review PR A, vấn đề Vừa 1: Number('') = 0 làm mọi lượt 503; Number('20usd') = NaN làm BigInt() ném lỗi.
  it('AI_MONTHLY_BUDGET_USD rỗng/khoảng trắng → 20 (không phải 0); có khoảng trắng hai đầu vẫn đọc được', () => {
    expect(aiConfigFromEnv({ AI_MONTHLY_BUDGET_USD: '' }).monthlyBudgetUsd).toBe(20);
    expect(aiConfigFromEnv({ AI_MONTHLY_BUDGET_USD: '   ' }).monthlyBudgetUsd).toBe(20);
    expect(aiConfigFromEnv({ AI_MONTHLY_BUDGET_USD: ' 7.5 ' }).monthlyBudgetUsd).toBe(7.5);
  });

  it('parseMonthlyBudgetUsd: không phải số dương hữu hạn → null; aiConfigFromEnv khi đó dùng 20 (env-check đã chặn ở production)', () => {
    for (const raw of ['20usd', 'abc', '0', '-1', 'Infinity', 'NaN']) {
      expect(parseMonthlyBudgetUsd(raw), raw).toBeNull();
      expect(aiConfigFromEnv({ AI_MONTHLY_BUDGET_USD: raw }).monthlyBudgetUsd, raw).toBe(20);
    }
    expect(parseMonthlyBudgetUsd(undefined)).toBe(20);
    expect(parseMonthlyBudgetUsd('12')).toBe(12);
  });

  it('bảng giá có cả hai model mặc định (USD/1M token)', () => {
    expect(AI_PRICES['claude-haiku-5-5']).toEqual({ inputPerMTok: 0.1, outputPerMTok: 0.5 });
    expect(AI_PRICES['claude-sonnet-5-5']).toEqual({ inputPerMTok: 2, outputPerMTok: 10 });
  });
});
