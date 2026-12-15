import type { BetaMessage, MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import type { AiModels } from './ai-config.js';
import { AiProvider, type AiRequest, type AiResponse } from './ai.provider.js';

/** Phần SDK mà adapter cần (chỉ một hàm), để test có thể thay bằng bản giả. */
export interface MessagesApi {
  create(params: MessageCreateParamsNonStreaming): Promise<BetaMessage>;
}

/**
 * Gọi Claude qua SDK chính thức. Chỉ lo việc gửi/nhận; chi phí, hạn mức, kiểm khuôn là việc của AiService.
 * - output_config.format ép AI trả đúng JSON Schema.
 * - fallbacks "default": nếu model từ chối vì chính sách, API tự chạy lại trên model dự phòng trong cùng lời gọi.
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
      model: req.purpose === 'TURN' ? this.models.turn : this.models.feedback,
      max_tokens: req.maxTokens,
      system: req.system,
      messages: [{ role: 'user', content: req.user }],
      output_config: {
        format: { type: 'json_schema', schema: req.schema },
        // Lượt hỏi cần nhanh; chấm điểm cần cân nhắc kỹ hơn.
        effort: req.purpose === 'TURN' ? 'low' : 'medium',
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
