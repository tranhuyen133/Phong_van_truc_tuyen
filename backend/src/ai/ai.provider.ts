import type { ScoreContext, TurnContext } from './ai.types.js';

export interface AiRequest {
  purpose: 'TURN' | 'FEEDBACK';
  system: string;
  user: string;
  /** JSON Schema của kết quả, gửi cho nhà cung cấp để ép khuôn trả về. */
  schema: Record<string, unknown>;
  maxTokens: number;
  /** Ngữ cảnh gốc; nhà cung cấp thật bỏ qua, bản giả dùng để trả lời có kịch bản. */
  context: TurnContext | ScoreContext;
}

export interface AiResponse {
  json: unknown;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** Lớp gọi nhà cung cấp AI thuần (không biết gì về chi phí hay hạn mức). Token DI là chính lớp này. */
export abstract class AiProvider {
  abstract complete(req: AiRequest): Promise<AiResponse>;
}
