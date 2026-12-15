import type { BetaMessage, MessageCreateParamsNonStreaming } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { AnthropicAiProvider, type MessagesApi } from './anthropic-ai.provider.js';
import type { AiRequest } from './ai.provider.js';
import type { TurnContext } from './ai.types.js';

const ctx: TurnContext = {
  language: 'vi',
  trackName: 'Backend',
  level: 'fresher',
  jdText: null,
  mainQuestionCount: 3,
  questionIndex: 0,
  followUpsOnCurrent: 0,
  allowedActions: ['NEXT_QUESTION'],
  transcript: [],
};

const schema = { type: 'object', properties: { action: { type: 'string' } }, required: ['action'] };
const req = (over: Partial<AiRequest> = {}): AiRequest => ({
  purpose: 'TURN',
  system: 'Bạn là người phỏng vấn.',
  user: '<du_lieu>...</du_lieu>',
  schema,
  maxTokens: 1024,
  context: ctx,
  ...over,
});

function message(over: Partial<BetaMessage> = {}): BetaMessage {
  return {
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-sonnet-5-5',
    stop_reason: 'end_turn',
    content: [{ type: 'text', text: '{"action":"NEXT_QUESTION","text":"Câu 1"}' }],
    usage: { input_tokens: 1200, output_tokens: 80 },
    ...over,
  } as unknown as BetaMessage;
}

function setup(reply: BetaMessage | Error) {
  const create = vi.fn((_p: MessageCreateParamsNonStreaming) =>
    reply instanceof Error ? Promise.reject(reply) : Promise.resolve(reply),
  );
  const api: MessagesApi = { create, createStream: vi.fn() };
  return { create, provider: new AnthropicAiProvider(api, { turn: 'claude-sonnet-5-5', feedback: 'claude-sonnet-5-5' }) };
}

describe('AnthropicAiProvider', () => {
  it('FR-07 T1: lượt hỏi gửi model lượt hỏi, lượt chấm gửi model chấm', async () => {
    const create = vi.fn((_p: MessageCreateParamsNonStreaming) => Promise.resolve(message()));
    const provider = new AnthropicAiProvider({ create, createStream: vi.fn() }, { turn: 'claude-haiku-5-5', feedback: 'claude-sonnet-5-5' });
    await provider.complete(req());
    await provider.complete(req({ purpose: 'FEEDBACK', maxTokens: 8000 }));
    expect(create.mock.calls.map((c) => c[0].model)).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-5']);
  });

  it('gửi đúng model, system, câu hỏi, khuôn JSON và bật dự phòng khi bị từ chối', async () => {
    const { create, provider } = setup(message());
    await provider.complete(req());
    const p = create.mock.calls[0][0];
    expect(p.model).toBe('claude-sonnet-5-5');
    expect(p.max_tokens).toBe(1024);
    expect(p.system).toBe('Bạn là người phỏng vấn.');
    expect(p.messages).toEqual([{ role: 'user', content: '<du_lieu>...</du_lieu>' }]);
    expect(p.output_config?.format).toEqual({ type: 'json_schema', schema });
    expect(p.betas).toContain('server-side-fallback-2026-07-01');
    expect(p.fallbacks).toBe('default');
  });

  it('lượt hỏi dùng effort thấp (nhanh, rẻ); chấm điểm dùng effort cao hơn', async () => {
    const a = setup(message());
    await a.provider.complete(req());
    expect(a.create.mock.calls[0][0].output_config?.effort).toBe('low');
    const b = setup(message());
    await b.provider.complete(req({ purpose: 'FEEDBACK', maxTokens: 8000 }));
    expect(b.create.mock.calls[0][0].output_config?.effort).toBe('medium');
  });

  it('trả JSON đã đọc, model thực chạy và số token (để tính tiền)', async () => {
    const { provider } = setup(message({ model: 'claude-sonnet-5-5' }));
    const res = await provider.complete(req());
    expect(res).toEqual({
      json: { action: 'NEXT_QUESTION', text: 'Câu 1' },
      model: 'claude-sonnet-5-5',
      inputTokens: 1200,
      outputTokens: 80,
    });
  });

  it('bỏ qua khối thinking, chỉ đọc khối text', async () => {
    const { provider } = setup(
      message({
        content: [
          { type: 'thinking', thinking: '', signature: 's' },
          { type: 'text', text: '{"action":"CLOSE","text":"Hết"}' },
        ] as unknown as BetaMessage['content'],
      }),
    );
    expect((await provider.complete(req())).json).toEqual({ action: 'CLOSE', text: 'Hết' });
  });

  it('JSON hỏng: trả json null (để AiService thử lại) nhưng vẫn báo token đã tốn', async () => {
    const { provider } = setup(message({ content: [{ type: 'text', text: '{"action":' }] as BetaMessage['content'] }));
    const res = await provider.complete(req());
    expect(res.json).toBeNull();
    expect(res.inputTokens).toBe(1200);
  });

  it('bị cắt vì hết max_tokens: json null (không đọc nửa câu)', async () => {
    const { provider } = setup(message({ stop_reason: 'max_tokens' }));
    expect((await provider.complete(req())).json).toBeNull();
  });

  it('AI từ chối (refusal) cả chuỗi dự phòng: báo lỗi để thành 502', async () => {
    const { provider } = setup(message({ stop_reason: 'refusal', content: [] }));
    await expect(provider.complete(req())).rejects.toThrow(/từ chối/);
  });

  it('lỗi mạng/API từ SDK: ném tiếp cho AiService xử lý', async () => {
    const { provider } = setup(new Error('timeout'));
    await expect(provider.complete(req())).rejects.toThrow('timeout');
  });
});
