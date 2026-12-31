import { Logger } from '@nestjs/common';
import { type AiModels } from './ai-config.js';
import {
  AiProvider,
  type AiRequest,
  type AiResponse,
  type AiStreamRequest,
  type TurnStreamEvent,
} from './ai.provider.js';

interface GeminiCandidate {
  content?: { parts?: Array<{ text?: string }> };
  finishReason?: string;
}

interface GeminiResponse {
  candidates?: GeminiCandidate[];
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
  };
  error?: { message?: string };
}

/**
 * Gọi Google Gemini REST API (v1beta) bằng fetch.
 * - complete: ép JSON qua responseMimeType = application/json và responseJsonSchema.
 * - streamTurn: gọi generateContent với AbortSignal và phát sự kiện tương thích AiService.
 */
export class GeminiAiProvider extends AiProvider {
  private readonly logger = new Logger(GeminiAiProvider.name);

  constructor(
    private readonly apiKey: string,
    private readonly models: AiModels,
  ) {
    super();
  }

  private async callGemini(
    model: string,
    system: string,
    user: string,
    maxTokens: number,
    schema?: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<{ text: string; inputTokens: number; outputTokens: number }> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        maxOutputTokens: maxTokens,
        ...(schema ? { responseMimeType: 'application/json', responseJsonSchema: schema } : {}),
      },
    };

    const maxRetries = 2;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal,
      });

      const data = (await res.json()) as GeminiResponse;
      if (!res.ok) {
        const msg = data.error?.message || `Gemini API lỗi HTTP ${res.status}`;
        if ((res.status === 503 || res.status === 429) && attempt < maxRetries && !signal?.aborted) {
          this.logger.warn(`Gemini HTTP ${res.status}, thử lại lần ${attempt + 1}...`);
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
        this.logger.error(`Gemini HTTP ${res.status}: ${msg}`);
        throw new Error(msg);
      }

      const candidate = data.candidates?.[0];
      if (candidate?.finishReason === 'SAFETY') {
        throw new Error('AI từ chối yêu cầu (SAFETY).');
      }

      const text = candidate?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
      return {
        text,
        inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
      };
    }
    throw new Error('Gemini API quá tải sau nhiều lần thử.');
  }

  async complete(req: AiRequest): Promise<AiResponse> {
    const model = req.purpose === 'TURN' ? this.models.turn : this.models.feedback;
    const { text, inputTokens, outputTokens } = await this.callGemini(
      model,
      req.system,
      req.user,
      req.maxTokens,
      req.schema,
    );

    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }

    return { json, model, inputTokens, outputTokens };
  }

  async *streamTurn(req: AiStreamRequest, signal: AbortSignal): AsyncGenerator<TurnStreamEvent> {
    const model = this.models.turn;
    const { text, inputTokens, outputTokens } = await this.callGemini(
      model,
      req.system,
      req.user,
      req.maxTokens,
      undefined,
      signal,
    );

    yield { type: 'start', model, inputTokens };
    if (text) {
      yield { type: 'text', text };
    }
    yield { type: 'usage', outputTokens, inputTokens };
  }
}

/**
 * Gửi trực tiếp file PDF (inlineData) lên Gemini để trích xuất toàn bộ nội dung CV đúng thứ tự đọc (tránh lệch cột).
 * Trả về null nếu thiếu key hoặc lỗi để caller fallback về unpdf.
 */
export async function readPdfWithGemini(buffer: Buffer, env: NodeJS.ProcessEnv = process.env): Promise<string | null> {
  const apiKey = env.GEMINI_API_KEY?.trim();
  const model = env.AI_MODEL_TURN?.trim() || 'gemini-flash-lite-latest';
  if (!apiKey || !model.startsWith('gemini-')) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: buffer.toString('base64'),
            },
          },
          {
            text:
              'Hãy đọc toàn bộ file CV PDF này và trình bày lại thành văn bản có cấu trúc rõ ràng theo từng mục:\n' +
              '- Họ tên, vị trí ứng tuyển, thông tin liên hệ\n' +
              '- Mục tiêu nghề nghiệp\n' +
              '- Học vấn\n' +
              '- Kinh nghiệm làm việc\n' +
              '- Dự án\n' +
              '- Kỹ năng chuyên môn & Kỹ năng mềm\n' +
              '- Ngoại ngữ / Chứng chỉ / Điểm mạnh (nếu có)\n' +
              'Nối liền các câu bị ngắt dòng giữa chừng, mỗi ý một dòng rõ ràng. Chỉ trả về nội dung từ CV, không thêm nhận xét hay bịa đặt.',
          },
        ],
      },
    ],
    generationConfig: { maxOutputTokens: 4096 },
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
    return text || null;
  } catch {
    return null;
  }
}
