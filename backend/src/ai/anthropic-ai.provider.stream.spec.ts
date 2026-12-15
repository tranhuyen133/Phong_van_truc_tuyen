import type {
  BetaRawMessageStreamEvent,
  MessageCreateParamsStreaming,
} from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { AiInvalidOutputError, type AiStreamRequest, type TurnStreamEvent } from './ai.provider.js';
import type { TurnContext } from './ai.types.js';
import { AnthropicAiProvider, type MessagesApi, type StreamRequestOptions } from './anthropic-ai.provider.js';

// FR-07 T3: adapter Anthropic stream lượt hỏi, với MessagesApi giả (không gọi API thật).
const ctx: TurnContext = {
  language: 'vi',
  trackName: 'Backend',
  level: 'fresher',
  jdText: null,
  mainQuestionCount: 3,
  questionIndex: 0,
  followUpsOnCurrent: 0,
  allowedActions: [],
  transcript: [],
};
const req: AiStreamRequest = {
  system: 'Bạn là người phỏng vấn.',
  user: '<du_lieu>...</du_lieu>',
  maxTokens: 1024,
  context: ctx,
  allowed: ['ASK'],
};

const ev = (e: Record<string, unknown>) => e as unknown as BetaRawMessageStreamEvent;
const start = (model = 'claude-haiku-5-5', input = 900) =>
  ev({ type: 'message_start', message: { model, usage: { input_tokens: input, output_tokens: 1 } } });
const text = (t: string) => ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: t } });
const msgDelta = (stop: string | null, output: number, input: number | null = null) =>
  ev({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: output, input_tokens: input } });

async function* fromList(list: (BetaRawMessageStreamEvent | Error)[]): AsyncGenerator<BetaRawMessageStreamEvent> {
  for (const e of list) {
    if (e instanceof Error) throw e;
    yield e;
  }
}

function setup(list: (BetaRawMessageStreamEvent | Error)[] | Error) {
  const createStream = vi.fn((_p: MessageCreateParamsStreaming, _o: StreamRequestOptions) =>
    list instanceof Error ? Promise.reject(list) : Promise.resolve(fromList(list)),
  );
  const api: MessagesApi = { create: vi.fn(), createStream };
  return { createStream, provider: new AnthropicAiProvider(api, { turn: 'claude-haiku-5-5', feedback: 'claude-sonnet-5-5' }) };
}

async function collect(it: AsyncIterable<TurnStreamEvent>): Promise<{ events: TurnStreamEvent[]; error: unknown }> {
  const events: TurnStreamEvent[] = [];
  try {
    for await (const e of it) events.push(e);
    return { events, error: null };
  } catch (error) {
    return { events, error };
  }
}

describe('AnthropicAiProvider.streamTurn', () => {
  it('gửi model lượt hỏi, stream, effort thấp; không ép JSON, không fallbacks; truyền signal, maxRetries 0, timeout 30 giây', async () => {
    const { createStream, provider } = setup([start(), text('ACTION: ASK\nChào'), msgDelta('end_turn', 20)]);
    const ac = new AbortController();
    await collect(provider.streamTurn(req, ac.signal));
    const [p, o] = createStream.mock.calls[0]!;
    expect(p.model).toBe('claude-haiku-5-5');
    expect(p.stream).toBe(true);
    expect(p.max_tokens).toBe(1024);
    expect(p.system).toBe('Bạn là người phỏng vấn.');
    expect(p.messages).toEqual([{ role: 'user', content: '<du_lieu>...</du_lieu>' }]);
    expect(p.output_config?.effort).toBe('low');
    expect(p.output_config?.format).toBeUndefined();
    expect(p.fallbacks).toBeUndefined();
    expect(o.signal).toBe(ac.signal);
    expect(o.maxRetries).toBe(0);
    expect(o.timeout).toBe(30_000);
  });

  it('message_start → start; text_delta → text (bỏ thinking và mẩu rỗng); message_delta → usage', async () => {
    const { provider } = setup([
      start('claude-haiku-5-5', 900),
      ev({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } }),
      ev({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'nghĩ...' } }),
      text('ACTION: A'),
      text(''),
      text('SK\nXin chào'),
      msgDelta('end_turn', 42, 905),
      ev({ type: 'message_stop' }),
    ]);
    const { events, error } = await collect(provider.streamTurn(req, new AbortController().signal));
    expect(error).toBeNull();
    expect(events).toEqual([
      { type: 'start', model: 'claude-haiku-5-5', inputTokens: 900 },
      { type: 'text', text: 'ACTION: A' },
      { type: 'text', text: 'SK\nXin chào' },
      { type: 'usage', outputTokens: 42, inputTokens: 905 },
    ]);
  });

  it('refusal: vẫn báo usage (để ghi chi phí), rồi ném lỗi "từ chối"', async () => {
    const { provider } = setup([start(), text('ACTION: ASK\nCâu'), msgDelta('refusal', 7)]);
    const { events, error } = await collect(provider.streamTurn(req, new AbortController().signal));
    expect(events.at(-1)).toEqual({ type: 'usage', outputTokens: 7 });
    expect((error as Error).message).toMatch(/từ chối/);
    expect(error).not.toBeInstanceOf(AiInvalidOutputError);
  });

  it('hết max_tokens (bị cắt): báo usage rồi ném AiInvalidOutputError (sai khuôn, không lưu nửa câu)', async () => {
    const { provider } = setup([start(), text('ACTION: ASK\nCâu bị cắt'), msgDelta('max_tokens', 1024)]);
    const { events, error } = await collect(provider.streamTurn(req, new AbortController().signal));
    expect(events.at(-1)).toEqual({ type: 'usage', outputTokens: 1024 });
    expect(error).toBeInstanceOf(AiInvalidOutputError);
  });

  // Review T3+T4 Nhẹ 2: chỉ end_turn / stop_sequence (hoặc chưa có) là kết thúc trọn câu.
  it.each(['model_context_window_exceeded', 'pause_turn', 'compaction', 'lý do mới chưa biết'])(
    'stop_reason %s: báo usage rồi ném AiInvalidOutputError (không lưu nửa câu)',
    async (stop) => {
      const { provider } = setup([start(), text('ACTION: ASK\nCâu bị cắt'), msgDelta(stop, 30)]);
      const { events, error } = await collect(provider.streamTurn(req, new AbortController().signal));
      expect(events.at(-1)).toEqual({ type: 'usage', outputTokens: 30 });
      expect(error).toBeInstanceOf(AiInvalidOutputError);
    },
  );

  it.each(['end_turn', 'stop_sequence', null])('stop_reason %s: kết thúc bình thường, không lỗi', async (stop) => {
    const { provider } = setup([start(), text('ACTION: ASK\nCâu'), msgDelta(stop, 5)]);
    const { error } = await collect(provider.streamTurn(req, new AbortController().signal));
    expect(error).toBeNull();
  });

  it('lỗi khi mở stream (SDK/mạng): ném tiếp, không phát sự kiện', async () => {
    const { provider } = setup(new Error('ECONNRESET'));
    const { events, error } = await collect(provider.streamTurn(req, new AbortController().signal));
    expect(events).toEqual([]);
    expect((error as Error).message).toBe('ECONNRESET');
  });

  it('lỗi giữa chừng: giữ các sự kiện đã phát, rồi ném tiếp', async () => {
    const { provider } = setup([start(), text('ACTION: ASK\nCâ'), new Error('stream đứt')]);
    const { events, error } = await collect(provider.streamTurn(req, new AbortController().signal));
    expect(events.map((e) => e.type)).toEqual(['start', 'text']);
    expect((error as Error).message).toBe('stream đứt');
  });
});
