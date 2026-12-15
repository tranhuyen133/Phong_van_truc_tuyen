import type { AiStreamRequest, TurnStreamEvent } from './ai.provider.js';
import type { TurnContext } from './ai.types.js';
import { FakeAiProvider } from './fake-ai.provider.js';
import { ActionLineParser } from './turn-protocol.js';

// FR-07 T3, spec Q8: bản giả stream theo giao thức (b), có kịch bản lỗi/treo/hủy. Không gọi AI thật.
const ctx: TurnContext = {
  language: 'vi',
  trackName: 'Backend',
  level: 'fresher',
  jdText: null,
  mainQuestionCount: 2,
  questionIndex: 0,
  followUpsOnCurrent: 0,
  allowedActions: [],
  transcript: [],
};
const req = (over: Partial<AiStreamRequest> = {}): AiStreamRequest => ({
  system: '',
  user: '',
  maxTokens: 512,
  context: ctx,
  allowed: ['ASK'],
  ...over,
});

async function collect(it: AsyncIterable<TurnStreamEvent>): Promise<{ events: TurnStreamEvent[]; error: unknown }> {
  const events: TurnStreamEvent[] = [];
  try {
    for await (const e of it) events.push(e);
    return { events, error: null };
  } catch (error) {
    return { events, error };
  }
}

const texts = (events: TurnStreamEvent[]) => events.flatMap((e) => (e.type === 'text' ? [e.text] : []));

describe('FakeAiProvider.streamTurn', () => {
  it('mặc định: start (model fake, token vào) → các mẩu chữ theo giao thức (b) → usage (token ra)', async () => {
    const { events, error } = await collect(new FakeAiProvider().streamTurn(req(), new AbortController().signal));
    expect(error).toBeNull();
    expect(events[0]).toEqual({ type: 'start', model: 'fake', inputTokens: 500 });
    expect(events.at(-1)).toEqual({ type: 'usage', outputTokens: 100 });
    const raw = texts(events).join('');
    expect(raw.startsWith('ACTION: ASK\n')).toBe(true);
    // Bộ tách đọc được: đúng hành động, có chữ.
    const p = new ActionLineParser(['ASK']);
    const body = texts(events).map((t) => p.push(t)).join('');
    expect(p.finish()).toBe('ASK');
    expect(body.length).toBeGreaterThan(0);
  });

  it('chọn hành động trong danh sách của lượt: câu trả lời ngắn → FOLLOW_UP; hết câu chính → CLOSE; sang câu mới → NEXT', async () => {
    const short: TurnContext = { ...ctx, questionIndex: 1, transcript: [{ speaker: 'USER', kind: 'ANSWER', text: 'Ngắn' }] };
    const head = async (r: AiStreamRequest) =>
      texts((await collect(new FakeAiProvider().streamTurn(r, new AbortController().signal))).events).join('').split('\n')[0];
    expect(await head(req({ context: short, allowed: ['FOLLOW_UP', 'NEXT'] }))).toBe('ACTION: FOLLOW_UP');
    expect(await head(req({ context: { ...short, followUpsOnCurrent: 2 }, allowed: ['CLOSE'] }))).toBe('ACTION: CLOSE');
    expect(await head(req({ context: { ...short, followUpsOnCurrent: 2 }, allowed: ['NEXT'] }))).toBe('ACTION: NEXT');
  });

  it('cắt mẩu theo chunkSize (cắt cả giữa dòng ACTION)', async () => {
    const { events } = await collect(new FakeAiProvider({ chunkSize: 3 }).streamTurn(req(), new AbortController().signal));
    const parts = texts(events);
    expect(parts[0]).toBe('ACT');
    expect(parts.slice(0, -1).every((t) => t.length === 3)).toBe(true);
  });

  it('độ trễ giữa các mẩu', async () => {
    const t0 = Date.now();
    await collect(new FakeAiProvider({ chunkSize: 20, delayMs: 15 }).streamTurn(req(), new AbortController().signal));
    expect(Date.now() - t0).toBeGreaterThanOrEqual(30);
  });

  it('lỗi sau mẩu thứ n: đã có start và đúng n mẩu chữ, rồi ném lỗi', async () => {
    const { events, error } = await collect(
      new FakeAiProvider({ chunkSize: 2, failAfterChunks: 3 }).streamTurn(req(), new AbortController().signal),
    );
    expect(events[0]?.type).toBe('start');
    expect(texts(events)).toHaveLength(3);
    expect(error).toBeInstanceOf(Error);
  });

  it('dòng đầu sai khuôn (firstLine): bộ tách báo sai khuôn', async () => {
    const { events } = await collect(
      new FakeAiProvider({ firstLine: 'Chào bạn!' }).streamTurn(req(), new AbortController().signal),
    );
    const p = new ActionLineParser(['ASK']);
    expect(() => {
      for (const t of texts(events)) p.push(t);
      p.finish();
    }).toThrow();
  });

  it('treo trước chữ đầu: có start, không có mẩu chữ nào; hủy thì kết thúc bằng AbortError', async () => {
    const ac = new AbortController();
    const done = collect(new FakeAiProvider({ hang: 'before-first' }).streamTurn(req(), ac.signal));
    setTimeout(() => ac.abort(), 20);
    const { events, error } = await done;
    expect(events.map((e) => e.type)).toEqual(['start']);
    expect((error as Error).name).toBe('AbortError');
  });

  it('treo giữa chừng: có vài mẩu chữ rồi dừng; hủy thì AbortError', async () => {
    const ac = new AbortController();
    const done = collect(new FakeAiProvider({ chunkSize: 4, hang: 'mid' }).streamTurn(req(), ac.signal));
    setTimeout(() => ac.abort(), 20);
    const { events, error } = await done;
    expect(texts(events).length).toBeGreaterThan(0);
    expect(events.some((e) => e.type === 'usage')).toBe(false);
    expect((error as Error).name).toBe('AbortError');
  });

  it('tín hiệu đã hủy từ trước: không phát sự kiện nào', async () => {
    const ac = new AbortController();
    ac.abort();
    const { events, error } = await collect(new FakeAiProvider().streamTurn(req(), ac.signal));
    expect(events).toEqual([]);
    expect((error as Error).name).toBe('AbortError');
  });

  it('hủy trong lúc chờ độ trễ: dừng ngay, không chờ hết', async () => {
    const ac = new AbortController();
    const t0 = Date.now();
    const done = collect(new FakeAiProvider({ chunkSize: 1, delayMs: 1000 }).streamTurn(req(), ac.signal));
    setTimeout(() => ac.abort(), 20);
    const { error } = await done;
    expect((error as Error).name).toBe('AbortError');
    expect(Date.now() - t0).toBeLessThan(500);
  });
});
