import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { AiInvalidOutputError, AiProvider, type AiResponse, type AiStreamRequest, type TurnStreamEvent } from './ai.provider.js';
import { AiService, AiTurnError, type AiConfig, type StreamTurnResult } from './ai.service.js';
import type { ScoreContext, TurnContext } from './ai.types.js';
import type { StreamAction } from './turn-protocol.js';

// FR-07 T4: AiService.streamTurn (spec Q1, Q4, Q4a, Q7). Đồng hồ giả, không gọi AI thật, không chờ thật.

const config: AiConfig = {
  models: { turn: 'model-re', feedback: 'model-dat' },
  monthlyBudgetUsd: 20,
  prices: {
    'model-re': { inputPerMTok: 1, outputPerMTok: 5 },
    'model-dat': { inputPerMTok: 4, outputPerMTok: 20 },
  },
};

const ctx: TurnContext = {
  language: 'vi',
  trackName: 'Backend',
  level: 'fresher',
  jdText: null,
  mainQuestionCount: 3,
  questionIndex: 1,
  followUpsOnCurrent: 0,
  allowedActions: [],
  transcript: [
    { speaker: 'AI', kind: 'QUESTION', text: 'REST là gì?' },
    { speaker: 'USER', kind: 'ANSWER', text: 'Câu trả lời bí mật của ứng viên' },
  ],
};
const ALLOWED: StreamAction[] = ['FOLLOW_UP', 'NEXT'];
const owner = { userId: 'u1', sessionId: 's1' };

type Step = TurnStreamEvent | { wait: number } | { hang: true } | Error;

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      const e = new Error('aborted');
      e.name = 'AbortError';
      reject(e);
    });
  });
}

/** Nhà cung cấp theo kịch bản. `hang` cố tình không nghe signal: AiService phải tự dừng đúng giờ. */
class ScriptProvider extends AiProvider {
  readonly calls: { req: AiStreamRequest; signal: AbortSignal }[] = [];
  /** finally của generator nhà cung cấp đã chạy (Nhẹ 1: AiService phải return() iterator khi dừng). */
  cleaned = false;
  constructor(
    private readonly steps: Step[],
    private readonly completeModel = 'model-dat',
  ) {
    super();
  }
  complete(): Promise<AiResponse> {
    return Promise.resolve({
      json: {
        ratings: [{ criterionKey: 'communication', score: 3, reason: 'Rõ', evidence: 'x' }],
        strengths: ['a'],
        improvements: ['1', '2', '3'],
      },
      model: this.completeModel,
      inputTokens: 1000,
      outputTokens: 200,
    });
  }
  async *streamTurn(req: AiStreamRequest, signal: AbortSignal): AsyncGenerator<TurnStreamEvent> {
    this.calls.push({ req, signal });
    try {
      for (const s of this.steps) {
        if (s instanceof Error) throw s;
        if ('wait' in s) {
          await sleep(s.wait, signal);
          continue;
        }
        if ('hang' in s) await new Promise<never>(() => undefined);
        else yield s;
      }
    } finally {
      this.cleaned = true;
    }
  }
}

const START: TurnStreamEvent = { type: 'start', model: 'model-re', inputTokens: 1000 };
const text = (t: string): TurnStreamEvent => ({ type: 'text', text: t });
const usage = (outputTokens: number, inputTokens?: number): TurnStreamEvent =>
  inputTokens === undefined ? { type: 'usage', outputTokens } : { type: 'usage', outputTokens, inputTokens };

function fakePrisma(spentMicros = 0n) {
  return {
    aiUsage: {
      aggregate: vi.fn().mockResolvedValue({ _sum: { costUsdMicros: spentMicros } }),
      create: vi.fn().mockResolvedValue({}),
    },
  };
}
const fakeAlerts = () => ({ checkAfterUsage: vi.fn(() => Promise.resolve()) });

function build(steps: Step[], spent = 0n) {
  const provider = new ScriptProvider(steps);
  const prisma = fakePrisma(spent);
  const alerts = fakeAlerts();
  const ai = new AiService(provider, prisma as never, config, alerts as never);
  return { provider, prisma, alerts, ai };
}

/** Đọc hết lượt: các mẩu chữ, kết quả cuối hoặc lỗi. */
async function drain(gen: AsyncGenerator<string, StreamTurnResult>) {
  const deltas: string[] = [];
  try {
    for (;;) {
      const r = await gen.next();
      if (r.done) return { deltas, result: r.value, error: null };
      deltas.push(r.value);
    }
  } catch (error) {
    return { deltas, result: null, error };
  }
}

const usageRows = (prisma: ReturnType<typeof fakePrisma>) =>
  prisma.aiUsage.create.mock.calls.map((c: unknown[]) => (c[0] as { data: Record<string, unknown> }).data);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(new Date('2026-12-15T05:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
});

describe('AiService.streamTurn', () => {
  it('chạm trần tháng: 503 trước khi gọi AI (trước khi mở stream), không ghi ai_usage', async () => {
    const { ai, provider, prisma } = build([START], 20_000_000n);
    await expect(ai.streamTurn(ctx, ALLOWED, owner)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(provider.calls).toHaveLength(0);
    expect(prisma.aiUsage.create).not.toHaveBeenCalled();
  });

  it('gửi prompt giao thức (b), đúng danh sách hành động và max_tokens cho nhà cung cấp', async () => {
    const { ai, provider } = build([START, text('ACTION: NEXT\nCâu 2'), usage(10)]);
    await drain(await ai.streamTurn(ctx, ALLOWED, owner));
    const { req } = provider.calls[0]!;
    expect(req.allowed).toEqual(ALLOWED);
    expect(req.system).toContain('ACTION: <HÀNH_ĐỘNG>');
    expect(req.user).toContain('Hành động được phép: FOLLOW_UP, NEXT.');
    expect(req.maxTokens).toBe(1024);
  });

  it('xong hợp lệ: chỉ phát phần chữ (không có dòng ACTION), trả { action, text } đã bỏ khoảng trắng cuối', async () => {
    const { ai } = build([START, text('ACTION: NE'), text('XT\n  Câu'), text(' hai?\n'), usage(30)]);
    const { deltas, result, error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
    expect(error).toBeNull();
    expect(deltas).toEqual(['Câu', ' hai?\n']);
    expect(deltas.join('')).not.toContain('ACTION');
    expect(result).toEqual({ action: 'NEXT', text: 'Câu hai?' });
  });

  it('ghi đúng một dòng ai_usage: model lượt hỏi, token cuối cùng nhà cung cấp báo, chi phí theo giá model đó', async () => {
    const { ai, prisma, alerts } = build([START, text('ACTION: NEXT\nCâu'), usage(5), usage(200, 1100)]);
    await drain(await ai.streamTurn(ctx, ALLOWED, owner));
    const rows = usageRows(prisma);
    expect(rows).toHaveLength(1);
    // 1100 × 1 + 200 × 5 = 2100 micro-USD.
    expect(rows[0]).toMatchObject({
      userId: 'u1',
      sessionId: 's1',
      purpose: 'TURN',
      model: 'model-re',
      inputTokens: 1100,
      outputTokens: 200,
      costUsdMicros: 2100n,
    });
    expect(alerts.checkAfterUsage).toHaveBeenCalledTimes(1);
  });

  describe('latency_first_token_ms: từ lúc server nhận yêu cầu tới lúc gửi delta đầu tiên cho client', () => {
    it('tính từ receivedAt, tới mẩu chữ đầu được phát (không phải mẩu thô đầu tiên chỉ có dòng ACTION)', async () => {
      const receivedAt = Date.now() - 200; // server nhận yêu cầu 200 ms trước (kiểm trần, đọc DB…)
      const { ai, prisma } = build([
        START,
        { wait: 300 },
        text('ACTION: NEXT\n'), // chưa có chữ cho client
        { wait: 100 },
        text('Câu hai'),
        usage(20),
      ]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner, { receivedAt }));
      await vi.advanceTimersByTimeAsync(1000);
      await done;
      expect(usageRows(prisma)[0]!.latencyFirstTokenMs).toBe(600);
    });

    it('không đặt receivedAt: tính từ lúc gọi streamTurn', async () => {
      const { ai, prisma } = build([START, { wait: 250 }, text('ACTION: NEXT\nCâu'), usage(1)]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner));
      await vi.advanceTimersByTimeAsync(1000);
      await done;
      expect(usageRows(prisma)[0]!.latencyFirstTokenMs).toBe(250);
    });

    it('lỗi trước khi có chữ cho client: null', async () => {
      const { ai, prisma } = build([START, text('ACTION: NEXT\n'), new Error('mạng đứt')]);
      await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect(usageRows(prisma)[0]!.latencyFirstTokenMs).toBeNull();
    });
  });

  describe('sai khuôn → AI_INVALID, không thử lại, hủy lời gọi, vẫn ghi chi phí', () => {
    it('dòng đầu sai: lỗi AI_INVALID, nhà cung cấp chỉ được gọi 1 lần và bị hủy, ai_usage có dòng', async () => {
      const { ai, provider, prisma } = build([START, text('Chào bạn!\nACTION: NEXT\nCâu'), usage(40)]);
      const { deltas, result, error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect(error).toBeInstanceOf(AiTurnError);
      expect((error as AiTurnError).code).toBe('AI_INVALID');
      expect(deltas).toEqual([]);
      expect(result).toBeNull();
      expect(provider.calls).toHaveLength(1);
      expect(provider.calls[0]!.signal.aborted).toBe(true);
      expect(usageRows(prisma)).toHaveLength(1);
    });

    it('hành động không được phép ở lượt này (CLOSE khi chỉ cho FOLLOW_UP/NEXT)', async () => {
      const { ai } = build([START, text('ACTION: CLOSE\nCảm ơn'), usage(10)]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect((error as AiTurnError).code).toBe('AI_INVALID');
    });

    it('không có chữ sau dòng ACTION: AI_INVALID khi hết lượt, đã ghi chi phí', async () => {
      const { ai, prisma } = build([START, text('ACTION: NEXT\n  '), usage(3)]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect((error as AiTurnError).code).toBe('AI_INVALID');
      expect(usageRows(prisma)[0]).toMatchObject({ outputTokens: 3 });
    });
  });

  describe('lỗi nhà cung cấp → AI_UNAVAILABLE', () => {
    it('lỗi trước khi nhà cung cấp nhận (chưa có start): không ghi ai_usage', async () => {
      const { ai, prisma } = build([new Error('401')]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect((error as AiTurnError).code).toBe('AI_UNAVAILABLE');
      expect(prisma.aiUsage.create).not.toHaveBeenCalled();
    });

    it('lỗi giữa chừng sau vài mẩu chữ: AI_UNAVAILABLE, ghi ai_usage (chưa có usage cuối → ước lượng token ra)', async () => {
      const { ai, prisma } = build([START, text('ACTION: NEXT\nCâu'), new Error('stream đứt')]);
      const { deltas, error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect(deltas).toEqual(['Câu']);
      expect((error as AiTurnError).code).toBe('AI_UNAVAILABLE');
      // 'ACTION: NEXT\nCâu' = 16 ký tự → 8 token ra; 1000 × 1 + 8 × 5 = 1040 micro-USD.
      expect(usageRows(prisma)[0]).toMatchObject({ inputTokens: 1000, outputTokens: 8, costUsdMicros: 1040n });
    });
  });

  // Spec Q7 (chốt 2026-12-15, review T3+T4 Vừa 1): chưa có usage cuối thì token ra = max(đã báo, ceil(ký tự đã nhận / 2)).
  describe('lượt dừng khi chưa có usage cuối: ước lượng token ra từ ký tự đã nhận', () => {
    it('hủy giữa chừng: 13 + 8 = 21 ký tự (tính cả dòng ACTION) → 11 token ra', async () => {
      const ac = new AbortController();
      const { ai, prisma } = build([START, text('ACTION: NEXT\n'), text('Câu hai?'), { hang: true }]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner, { signal: ac.signal }));
      await vi.advanceTimersByTimeAsync(100);
      ac.abort();
      await done;
      // 1000 × 1 + 11 × 5 = 1055 micro-USD.
      expect(usageRows(prisma)[0]).toMatchObject({ inputTokens: 1000, outputTokens: 11, costUsdMicros: 1055n });
    });

    it('quá 30 giây giữa chừng: ước lượng', async () => {
      const { ai, prisma } = build([START, text('ACTION: NEXT\nCâu hai?'), { hang: true }]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner));
      await vi.advanceTimersByTimeAsync(30_000);
      const { error } = await done;
      expect((error as AiTurnError).code).toBe('AI_UNAVAILABLE');
      expect(usageRows(prisma)[0]).toMatchObject({ outputTokens: 11 });
    });

    it('sai khuôn trước usage cuối: ước lượng cả mẩu sai', async () => {
      const { ai, prisma } = build([START, text('Chào bạn!\nACTION: NEXT\n'), usage(40)]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect((error as AiTurnError).code).toBe('AI_INVALID');
      // 23 ký tự → 12.
      expect(usageRows(prisma)[0]).toMatchObject({ outputTokens: 12 });
    });

    it('có usage cuối thì dùng đúng số đã báo, kể cả khi nhỏ hơn ước lượng', async () => {
      const { ai, prisma } = build([START, text('ACTION: NEXT\nCâu hai rất dài ở đây'), usage(4)]);
      await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect(usageRows(prisma)[0]).toMatchObject({ outputTokens: 4 });
    });

    it('chưa nhận ký tự nào (quá 10 giây): 0 token ra', async () => {
      const { ai, prisma } = build([START, { hang: true }]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner));
      await vi.advanceTimersByTimeAsync(10_000);
      await done;
      expect(usageRows(prisma)[0]).toMatchObject({ outputTokens: 0, costUsdMicros: 1000n });
    });
  });

  describe('giới hạn thời gian (spec Q4a): hủy lời gọi, AI_UNAVAILABLE', () => {
    it('10 giây chưa có mẩu chữ đầu (nhà cung cấp treo, không nghe signal): lỗi đúng lúc 10 giây', async () => {
      const { ai, provider, prisma } = build([START, { hang: true }]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner));
      let settled = false;
      void done.then(() => (settled = true));
      await vi.advanceTimersByTimeAsync(9_999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const { error } = await done;
      expect((error as AiTurnError).code).toBe('AI_UNAVAILABLE');
      expect(provider.calls[0]!.signal.aborted).toBe(true);
      expect(usageRows(prisma)[0]).toMatchObject({ outputTokens: 0, latencyFirstTokenMs: null });
    });

    it('đã có chữ đầu thì không còn giới hạn 10 giây; quá 30 giây cả lượt thì lỗi', async () => {
      const { ai, provider, prisma } = build([START, { wait: 500 }, text('ACTION: NEXT\nCâu'), { hang: true }]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner));
      let settled = false;
      void done.then(() => (settled = true));
      await vi.advanceTimersByTimeAsync(15_000);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(14_999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const { deltas, error } = await done;
      expect(deltas).toEqual(['Câu']);
      expect((error as AiTurnError).code).toBe('AI_UNAVAILABLE');
      expect(provider.calls[0]!.signal.aborted).toBe(true);
      expect(usageRows(prisma)[0]!.latencyFirstTokenMs).toBe(500);
    });

    it('xong trước giới hạn: hẹn giờ được dọn, không lỗi về sau', async () => {
      const { ai } = build([START, text('ACTION: NEXT\nCâu'), usage(1)]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect(error).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  describe('hủy (client ngắt kết nối): không trả kết quả, vẫn ghi ai_usage nếu nhà cung cấp đã nhận', () => {
    it('signal bị hủy giữa chừng: CANCELLED, nhà cung cấp bị hủy, ai_usage có token đã biết', async () => {
      const ac = new AbortController();
      const { ai, provider, prisma } = build([START, text('ACTION: NEXT\nCâu'), usage(12), { hang: true }]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner, { signal: ac.signal }));
      await vi.advanceTimersByTimeAsync(100);
      ac.abort();
      const { result, error } = await done;
      expect(result).toBeNull();
      expect((error as AiTurnError).code).toBe('CANCELLED');
      expect(provider.calls[0]!.signal.aborted).toBe(true);
      expect(usageRows(prisma)).toHaveLength(1);
      expect(usageRows(prisma)[0]).toMatchObject({ outputTokens: 12 });
    });

    it('signal đã hủy trước khi nhà cung cấp nhận: CANCELLED, không ghi ai_usage', async () => {
      const ac = new AbortController();
      ac.abort();
      const { ai, prisma } = build([{ wait: 10 }, START, text('ACTION: NEXT\nCâu')]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner, { signal: ac.signal }));
      expect((error as AiTurnError).code).toBe('CANCELLED');
      expect(prisma.aiUsage.create).not.toHaveBeenCalled();
    });

    it('bên gọi dừng đọc giữa chừng (return): hủy lời gọi, ghi ai_usage đúng một lần', async () => {
      const { ai, provider, prisma } = build([START, text('ACTION: NEXT\nCâu'), { hang: true }]);
      const gen = await ai.streamTurn(ctx, ALLOWED, owner);
      await gen.next();
      await gen.return({ action: 'NEXT', text: '' });
      expect(provider.calls[0]!.signal.aborted).toBe(true);
      expect(usageRows(prisma)).toHaveLength(1);
    });
  });

  // Review T3+T4: Nhẹ 1 (dọn iterator nhà cung cấp), Nhẹ 4 (các ca còn thiếu), Nhẹ 5 (signal đã hủy thì không gọi).
  describe('review T3+T4: dọn nhà cung cấp, phân loại lỗi, hủy', () => {
    it('Nhẹ 1: sai khuôn khi nhà cung cấp đang dừng ở yield → iterator được return(), finally của nó chạy', async () => {
      const { ai, provider } = build([START, text('Chào!\nACTION: NEXT\n'), text('còn nữa'), usage(5)]);
      await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect(provider.cleaned).toBe(true);
    });

    it('Nhẹ 1: bên gọi return() giữa chừng → iterator nhà cung cấp cũng được return()', async () => {
      const { ai, provider } = build([START, text('ACTION: NEXT\nCâu'), text(' hai'), usage(5)]);
      const gen = await ai.streamTurn(ctx, ALLOWED, owner);
      await gen.next();
      await gen.return({ action: 'NEXT', text: '' });
      expect(provider.cleaned).toBe(true);
    });

    it('Nhẹ 4: nhà cung cấp ném AiInvalidOutputError (hết max_tokens) → AI_INVALID', async () => {
      const { ai } = build([START, text('ACTION: NEXT\nCâu'), usage(1024), new AiInvalidOutputError('bị cắt vì hết max_tokens')]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect((error as AiTurnError).code).toBe('AI_INVALID');
    });

    it('Nhẹ 4: nhà cung cấp từ chối (refusal) → AI_UNAVAILABLE', async () => {
      const { ai } = build([START, text('ACTION: NEXT\nCâu'), usage(7), new Error('AI từ chối yêu cầu (refusal).')]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
      expect((error as AiTurnError).code).toBe('AI_UNAVAILABLE');
    });

    it('Nhẹ 4: hủy từ ngoài khi bên gọi đang dừng ở yield, rồi gọi next() → CANCELLED', async () => {
      const ac = new AbortController();
      const { ai, provider } = build([START, text('ACTION: NEXT\nCâu'), text(' hai'), usage(5)]);
      const gen = await ai.streamTurn(ctx, ALLOWED, owner, { signal: ac.signal });
      expect(await gen.next()).toEqual({ done: false, value: 'Câu' });
      ac.abort();
      await expect(gen.next()).rejects.toMatchObject({ code: 'CANCELLED' });
      expect(provider.calls[0]!.signal.aborted).toBe(true);
    });

    it('Nhẹ 4: mới có mẩu thô (chưa có delta cho client) thì hết giới hạn 10 giây, chỉ còn 30 giây', async () => {
      const { ai, prisma } = build([START, text('ACTION: NE'), { hang: true }]);
      const done = drain(await ai.streamTurn(ctx, ALLOWED, owner));
      let settled = false;
      void done.then(() => (settled = true));
      await vi.advanceTimersByTimeAsync(29_999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      const { error } = await done;
      expect((error as AiTurnError).code).toBe('AI_UNAVAILABLE');
      expect(usageRows(prisma)[0]).toMatchObject({ latencyFirstTokenMs: null });
    });

    it('Nhẹ 5: signal đã hủy từ trước → CANCELLED, không gọi nhà cung cấp, không ghi ai_usage', async () => {
      const ac = new AbortController();
      ac.abort();
      const { ai, provider, prisma } = build([START, text('ACTION: NEXT\nCâu'), usage(1)]);
      const { error } = await drain(await ai.streamTurn(ctx, ALLOWED, owner, { signal: ac.signal }));
      expect((error as AiTurnError).code).toBe('CANCELLED');
      expect(provider.calls).toHaveLength(0);
      expect(prisma.aiUsage.create).not.toHaveBeenCalled();
    });
  });

  // T5: e2e chạy với giới hạn ngắn (spec tiêu chí: "giới hạn cấu hình ngắn trong test"); mặc định vẫn 10 / 30 giây.
  it('turnTimeouts trong cấu hình thay cho 10 / 30 giây', async () => {
    const provider = new ScriptProvider([START, { hang: true }]);
    const ai = new AiService(
      provider,
      fakePrisma() as never,
      { ...config, turnTimeouts: { firstTokenMs: 50, totalMs: 100 } },
      fakeAlerts() as never,
    );
    const done = drain(await ai.streamTurn(ctx, ALLOWED, owner));
    let settled = false;
    void done.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(49);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(((await done).error as AiTurnError).code).toBe('AI_UNAVAILABLE');
  });

  it('log không chứa nội dung (câu trả lời, chữ AI viết), chỉ mã buổi, mục đích, độ trễ, số token', async () => {
    const logs: string[] = [];
    const spy = (m: unknown) => void logs.push(String(m));
    vi.spyOn(Logger.prototype, 'log').mockImplementation(spy);
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(spy);
    const ok = build([START, text('ACTION: NEXT\nCâu hỏi bí mật'), usage(9)]);
    await drain(await ok.ai.streamTurn(ctx, ALLOWED, owner));
    const bad = build([START, text('Chữ AI bí mật\nACTION: NEXT\n'), usage(9)]);
    await drain(await bad.ai.streamTurn(ctx, ALLOWED, owner));
    const all = logs.join('\n');
    expect(all).not.toMatch(/bí mật/);
    expect(all).toContain('s1');
    expect(all).toContain('TURN');
    vi.restoreAllMocks();
  });

  it('ghi ai_usage lỗi (DB) không che lỗi lượt và không làm treo', async () => {
    const { ai, prisma } = build([START, text('ACTION: NEXT\nCâu'), usage(1)]);
    prisma.aiUsage.create.mockRejectedValueOnce(new Error('db'));
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { result } = await drain(await ai.streamTurn(ctx, ALLOWED, owner));
    expect(result).toEqual({ action: 'NEXT', text: 'Câu' });
    vi.restoreAllMocks();
  });
});

// Review PR A, Nhẹ 7: hai model hai giá khác nhau ở tầng AiService.
describe('AiService: lượt hỏi và lượt chấm dùng model và giá riêng', () => {
  it('lượt hỏi ghi model lượt hỏi với giá rẻ và có độ trễ; lượt chấm ghi model chấm với giá đắt, độ trễ null', async () => {
    const { ai, prisma } = build([START, text('ACTION: NEXT\nCâu'), usage(200)]);
    await drain(await ai.streamTurn(ctx, ALLOWED, owner));
    const scoreCtx: ScoreContext = {
      language: 'vi',
      trackName: 'Backend',
      level: 'fresher',
      jdText: null,
      criteria: [{ key: 'communication', name: 'Giao tiếp', description: 'Rõ ràng' }],
      transcript: ctx.transcript,
    };
    await ai.scoreSession(scoreCtx, owner);
    const [turn, feedback] = usageRows(prisma);
    // Lượt hỏi: 1000 × 1 + 200 × 5 = 2000. Lượt chấm: 1000 × 4 + 200 × 20 = 8000.
    expect(turn).toMatchObject({ purpose: 'TURN', model: 'model-re', costUsdMicros: 2000n, latencyFirstTokenMs: 0 });
    expect(feedback).toMatchObject({ purpose: 'FEEDBACK', model: 'model-dat', costUsdMicros: 8000n });
    expect(feedback!.latencyFirstTokenMs ?? null).toBeNull();
  });
});
