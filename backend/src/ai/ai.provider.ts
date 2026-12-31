import type { AiPurposeName, CoverLetterContext, CvRewriteContext, ResumeContext, ResumeReviewContext, ScoreContext, TurnContext } from './ai.types.js';
import type { StreamAction } from './turn-protocol.js';

export interface AiRequest {
  purpose: AiPurposeName;
  system: string;
  user: string;
  /** JSON Schema của kết quả, gửi cho nhà cung cấp để ép khuôn trả về. */
  schema: Record<string, unknown>;
  maxTokens: number;
  /** Ngữ cảnh gốc; nhà cung cấp thật bỏ qua, bản giả dùng để trả lời có kịch bản. */
  context: TurnContext | ScoreContext | ResumeContext | ResumeReviewContext | CoverLetterContext | CvRewriteContext;
}

export interface AiResponse {
  json: unknown;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** FR-07: một lượt hỏi stream theo giao thức (b) (dòng `ACTION: ...` rồi chữ thuần, spec Q1). */
export interface AiStreamRequest {
  system: string;
  user: string;
  maxTokens: number;
  /** Ngữ cảnh gốc; nhà cung cấp thật bỏ qua, bản giả dùng để trả lời có kịch bản. */
  context: TurnContext;
  /** Hành động hợp lệ của lượt (nghiệp vụ quyết); bản giả chọn trong số này. */
  allowed: readonly StreamAction[];
}

/**
 * Sự kiện của một lượt stream. Nhà cung cấp chỉ chuyển chữ thô (kể cả dòng `ACTION`); tách dòng đầu và kiểm khuôn là
 * việc của AiService (ActionLineParser). Có `start` nghĩa là nhà cung cấp đã nhận lời gọi (có tính tiền).
 */
export type TurnStreamEvent =
  | { type: 'start'; model: string; inputTokens: number }
  | { type: 'text'; text: string }
  /** Số token cộng dồn tới lúc này (token vào chỉ có khi nhà cung cấp báo lại). */
  | { type: 'usage'; outputTokens: number; inputTokens?: number };

/**
 * AI trả sai khuôn: dòng đầu sai, hành động không được phép, không có chữ, hoặc bị cắt vì hết max_tokens.
 * Thông báo không chứa chữ AI viết (có thể lẫn nội dung người dùng; không đưa vào log).
 */
export class AiInvalidOutputError extends Error {
  constructor(reason: string) {
    super(`AI trả sai khuôn: ${reason}`);
    this.name = 'AiInvalidOutputError';
  }
}

/** Lớp gọi nhà cung cấp AI thuần (không biết gì về chi phí hay hạn mức). Token DI là chính lớp này. */
export abstract class AiProvider {
  /** Lượt chấm (và lượt hỏi kiểu cũ, bỏ khi FR-07 T5 xong): một lần, JSON. */
  abstract complete(req: AiRequest): Promise<AiResponse>;
  /** FR-07: lượt hỏi stream. Hủy bằng `signal`; lỗi hoặc hủy thì ném ra sau các sự kiện đã phát. */
  abstract streamTurn(req: AiStreamRequest, signal: AbortSignal): AsyncIterable<TurnStreamEvent>;
}
