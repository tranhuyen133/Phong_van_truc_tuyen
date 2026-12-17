/**
 * Cấu hình AI đọc từ biến môi trường (FR-07, NFR-05). Hàm thuần, không import Nest: config/env-check.ts dùng lại
 * AI_PRICES và aiModelsFromEnv để kiểm model lúc khởi động.
 */

/** Giá USD trên 1 triệu token. */
export interface ModelPrice {
  inputPerMTok: number;
  outputPerMTok: number;
}

/** Model cho từng loại lời gọi: lượt hỏi cần nhanh và rẻ, lượt chấm cần cân nhắc kỹ. */
export interface AiModels {
  turn: string;
  feedback: string;
}

export interface AiConfig {
  models: AiModels;
  monthlyBudgetUsd: number;
  prices: Record<string, ModelPrice>;
  /**
   * R3 (specs/chuan-bi-ra-mat): công tắc AI_ENABLED. false → mọi lời gọi AI trả 503 AI_DISABLED trước khi gọi nhà cung cấp.
   * Không đặt (cấu hình dựng tay trong test) = bật.
   */
  enabled?: boolean;
  /** Chỉ để test e2e đặt giới hạn ngắn; không đọc từ biến môi trường. Mặc định 10 giây chữ đầu, 30 giây cả lượt. */
  turnTimeouts?: { firstTokenMs: number; totalMs: number };
}

export const DEFAULT_MODEL_TURN = 'claude-haiku-5-5';
export const DEFAULT_MODEL_FEEDBACK = 'claude-sonnet-5-5';

/** Model của AI giả (FakeAiProvider): giá 0, không bao giờ là model thật ở production. */
export const FAKE_MODEL = 'fake';

/** Bảng giá USD/1M token. Đổi giá hoặc thêm model: sửa ở đây. */
export const AI_PRICES: Record<string, ModelPrice> = {
  'claude-sonnet-5-5': { inputPerMTok: 2, outputPerMTok: 10 },
  // Model dự phòng có thể trả lời khi Sonnet 5.5 từ chối.
  'claude-sonnet-5': { inputPerMTok: 2, outputPerMTok: 10 },
  'claude-haiku-5-5': { inputPerMTok: 0.1, outputPerMTok: 0.5 },
  'claude-opus-5-5': { inputPerMTok: 4, outputPerMTok: 20 },
  'gemini-3.5-flash-lite': { inputPerMTok: 0, outputPerMTok: 0 },
  'gemini-flash-lite-latest': { inputPerMTok: 0, outputPerMTok: 0 },
  [FAKE_MODEL]: { inputPerMTok: 0, outputPerMTok: 0 },
};

/** Model đặt bằng tiền thật được không: có trong bảng giá và không phải model của AI giả. */
export function isPricedModel(model: string): boolean {
  return model !== FAKE_MODEL && Object.hasOwn(AI_PRICES, model);
}

/** Đọc AI_MODEL_TURN, AI_MODEL_FEEDBACK (bỏ khoảng trắng; rỗng thì mặc định). AI_MODEL cũ không còn được đọc. */
export function aiModelsFromEnv(env: NodeJS.ProcessEnv): AiModels {
  return {
    turn: env.AI_MODEL_TURN?.trim() || DEFAULT_MODEL_TURN,
    feedback: env.AI_MODEL_FEEDBACK?.trim() || DEFAULT_MODEL_FEEDBACK,
  };
}

export const DEFAULT_MONTHLY_BUDGET_USD = 20;

/** FR-07, spec Q4a (câu C): lượt hỏi stream hủy sau 30 giây cả lượt, hoặc 10 giây chưa có chữ đầu. */
export const TURN_TIMEOUT_MS = 30_000;
export const TURN_FIRST_TOKEN_TIMEOUT_MS = 10_000;

/**
 * Trần chi phí tháng (USD). Không đặt hoặc rỗng → 20; không phải số dương hữu hạn → null.
 * (Number('') = 0 sẽ chặn mọi lượt; Number('20usd') = NaN làm BigInt() ném lỗi.)
 */
export function parseMonthlyBudgetUsd(raw: string | undefined): number | null {
  const s = raw?.trim();
  if (!s) return DEFAULT_MONTHLY_BUDGET_USD;
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * AI_ENABLED: không đặt, rỗng hoặc "true" → bật; "false" → tắt; giá trị khác → null (không hợp lệ). Chỉ nhận đúng hai chữ
 * thường (bỏ khoảng trắng hai đầu): "False", "0", "no" là lỗi cấu hình, không đoán ý.
 */
export function parseAiEnabled(raw: string | undefined): boolean | null {
  const s = raw?.trim();
  if (!s || s === 'true') return true;
  return s === 'false' ? false : null;
}

export function aiConfigFromEnv(env: NodeJS.ProcessEnv): AiConfig {
  return {
    // Giá trị sai: production bị env-check chặn; dev/test có cảnh báo và coi như bật.
    enabled: parseAiEnabled(env.AI_ENABLED) ?? true,
    models: aiModelsFromEnv(env),
    // Giá trị sai: production đã bị env-check chặn lúc khởi động; dev/test có cảnh báo và dùng mặc định.
    monthlyBudgetUsd: parseMonthlyBudgetUsd(env.AI_MONTHLY_BUDGET_USD) ?? DEFAULT_MONTHLY_BUDGET_USD,
    prices: AI_PRICES,
  };
}
