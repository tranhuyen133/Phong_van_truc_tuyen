import type {
  BetaMessage,
  BetaRawMessageStreamEvent,
  MessageCreateParamsNonStreaming,
  MessageCreateParamsStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { TURN_TIMEOUT_MS, type AiModels } from './ai-config.js';
import {
  AiInvalidOutputError,
  AiProvider,
  type AiRequest,
  type AiResponse,
  type AiStreamRequest,
  type TurnStreamEvent,
} from './ai.provider.js';
import type { AiPurposeName } from './ai.types.js';

/** Lời gọi nhẹ dùng model lượt hỏi (AI_MODEL_TURN, mặc định Haiku), effort thấp; còn lại dùng model chấm. */
const LIGHT: ReadonlySet<AiPurposeName> = new Set<AiPurposeName>(['TURN', 'CV_EXTRACT', 'COVER_LETTER', 'CV_REWRITE']);

/** Tùy chọn mỗi lời gọi stream (một phần RequestOptions của SDK). */
export interface StreamRequestOptions {
  signal: AbortSignal;
  maxRetries: number;
  timeout: number;
}

/** Phần SDK mà adapter cần (hai hàm), để test có thể thay bằng bản giả. */
export interface MessagesApi {
  create(params: MessageCreateParamsNonStreaming): Promise<BetaMessage>;
  createStream(params: MessageCreateParamsStreaming, options: StreamRequestOptions): Promise<AsyncIterable<BetaRawMessageStreamEvent>>;
}

/**
 * Gọi Claude qua SDK chính thức. Chỉ lo việc gửi/nhận; chi phí, hạn mức, kiểm khuôn là việc của AiService.
 * - complete (lượt chấm): output_config.format ép đúng JSON Schema; fallbacks "default" chạy lại trên model dự phòng
 *   khi bị từ chối vì chính sách.
 * - streamTurn (lượt hỏi, FR-07): chữ thuần theo giao thức (b), không ép JSON. Không bật fallbacks: chạy lại giữa chừng
 *   sẽ nối thêm một dòng ACTION vào giữa câu đã gửi cho người dùng; bị từ chối thì báo lỗi, người dùng bấm "Thử lại".
 */
export class AnthropicAiProvider extends AiProvider {
  constructor(
    private readonly messages: MessagesApi,
    /** Lượt hỏi (TURN) và lượt chấm (FEEDBACK) dùng model riêng (AI_MODEL_TURN, AI_MODEL_FEEDBACK). */
    private readonly models: AiModels,
  ) {
    super();
  }

  async complete(req: AiRequest): Promise<AiResponse> {
    const res = await this.messages.create({
      model: LIGHT.has(req.purpose) ? this.models.turn : this.models.feedback,
      max_tokens: req.maxTokens,
      system: req.system,
      messages: [{ role: 'user', content: req.user }],
      output_config: {
        format: { type: 'json_schema', schema: req.schema },
        // Lượt hỏi cần nhanh; chấm điểm cần cân nhắc kỹ hơn.
        effort: LIGHT.has(req.purpose) ? 'low' : 'medium',
      },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });

    if (res.stop_reason === 'refusal') {
      throw new Error('AI từ chối yêu cầu (refusal).');
    }
    return {
      // Bị cắt giữa chừng thì không đọc: AiService coi null là sai khuôn và thử lại.
      json: res.stop_reason === 'max_tokens' ? null : readJson(res),
      model: res.model,
      inputTokens: res.usage.input_tokens,
      outputTokens: res.usage.output_tokens,
    };
  }

  async *streamTurn(req: AiStreamRequest, signal: AbortSignal): AsyncGenerator<TurnStreamEvent> {
    const stream = await this.messages.createStream(
      {
        model: this.models.turn,
        max_tokens: req.maxTokens,
        system: req.system,
        messages: [{ role: 'user', content: req.user }],
        stream: true,
        output_config: { effort: 'low' },
      },
      // Có người đang chờ: không tự thử lại (spec Q4a); 30 giây là lớp chặn cuối, AiService tự đếm giờ và hủy bằng signal.
      { signal, maxRetries: 0, timeout: TURN_TIMEOUT_MS },
    );
    for await (const ev of stream) {
      switch (ev.type) {
        case 'message_start':
          yield { type: 'start', model: ev.message.model, inputTokens: ev.message.usage.input_tokens };
          break;
        case 'content_block_delta':
          // Chỉ chữ trả lời; bỏ thinking_delta và mẩu rỗng.
          if (ev.delta.type === 'text_delta' && ev.delta.text) yield { type: 'text', text: ev.delta.text };
          break;
        case 'message_delta': {
          const input = ev.usage.input_tokens;
          yield input === null
            ? { type: 'usage', outputTokens: ev.usage.output_tokens }
            : { type: 'usage', outputTokens: ev.usage.output_tokens, inputTokens: input };
          if (ev.delta.stop_reason === 'refusal') throw new Error('AI từ chối yêu cầu (refusal).');
          if (ev.delta.stop_reason === 'max_tokens') throw new AiInvalidOutputError('bị cắt vì hết max_tokens');
          // Chỉ end_turn / stop_sequence (hoặc chưa có) là trọn câu; lý do khác (tràn ngữ cảnh, pause_turn, lý do mới)
          // có thể để lại nửa câu: coi là sai khuôn, không lưu.
          if (ev.delta.stop_reason !== null && ev.delta.stop_reason !== 'end_turn' && ev.delta.stop_reason !== 'stop_sequence') {
            throw new AiInvalidOutputError(`dừng giữa chừng (${ev.delta.stop_reason})`);
          }
          break;
        }
        default:
          break;
      }
    }
  }
}

function readJson(res: BetaMessage): unknown {
  const text = res.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('');
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
