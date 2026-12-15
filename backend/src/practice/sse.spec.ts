import { Logger } from '@nestjs/common';
import { AiTurnError } from '../ai/ai.service.js';
import { TurnConflictError, type TurnDone } from './practice.errors.js';
import { abortOnClose, writeTurnStream, type SseResponse } from './sse.js';

// FR-07 spec Q3: SSE trên POST. Hàm ghi dùng chung cho /opening và answers.

class FakeRes implements SseResponse {
  statusCode = 0;
  headers: Record<string, string> = {};
  chunks: string[] = [];
  flushed = false;
  writableEnded = false;
  destroyed = false;
  status(code: number): this {
    this.statusCode = code;
    return this;
  }
  setHeader(name: string, value: string): this {
    this.headers[name.toLowerCase()] = value;
    return this;
  }
  flushHeaders(): void {
    this.flushed = true;
  }
  write(chunk: string): boolean {
    this.chunks.push(chunk);
    return true;
  }
  end(): this {
    this.writableEnded = true;
    return this;
  }
  get body(): string {
    return this.chunks.join('');
  }
}

const DONE: TurnDone = { turnId: 't1', kind: 'QUESTION', questionIndex: 2, sessionStatus: 'IN_PROGRESS', text: 'Câu hai?' };

async function* turn(parts: string[], end: TurnDone | Error): AsyncGenerator<string, TurnDone, undefined> {
  for (const p of parts) yield p;
  if (end instanceof Error) throw end;
  return end;
}

const log = new Logger('test');

describe('writeTurnStream', () => {
  it('đặt status 200 và header SSE, đẩy header ngay', async () => {
    const res = new FakeRes();
    await writeTurnStream(res, turn([], DONE), log);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('text/event-stream; charset=utf-8');
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.headers['x-accel-buffering']).toBe('no');
    expect(res.flushed).toBe(true);
  });

  it('mỗi mẩu là một sự kiện delta, cuối cùng done, rồi đóng', async () => {
    const res = new FakeRes();
    await writeTurnStream(res, turn(['Câu', ' hai?'], DONE), log);
    expect(res.body).toBe(
      'event: delta\ndata: {"text":"Câu"}\n\n' +
        'event: delta\ndata: {"text":" hai?"}\n\n' +
        `event: done\ndata: ${JSON.stringify(DONE)}\n\n`,
    );
    expect(res.writableEnded).toBe(true);
  });

  it('chữ có xuống dòng vẫn nằm trên một dòng data (JSON escape)', async () => {
    const res = new FakeRes();
    await writeTurnStream(res, turn(['a\nb'], DONE), log);
    expect(res.chunks[0]).toBe('event: delta\ndata: {"text":"a\\nb"}\n\n');
  });

  it.each(['AI_INVALID', 'AI_UNAVAILABLE'] as const)('AiTurnError %s → sự kiện error có mã và câu cố định, rồi đóng', async (code) => {
    const res = new FakeRes();
    const err = new AiTurnError(code);
    await writeTurnStream(res, turn(['Câu'], err), log);
    expect(res.chunks.at(-1)).toBe(`event: error\ndata: ${JSON.stringify({ code, message: err.message })}\n\n`);
    expect(res.writableEnded).toBe(true);
  });

  it('CANCELLED (client đã ngắt): không gửi gì thêm, vẫn đóng', async () => {
    const res = new FakeRes();
    await writeTurnStream(res, turn(['Câu'], new AiTurnError('CANCELLED')), log);
    expect(res.body).not.toContain('event: error');
    expect(res.writableEnded).toBe(true);
  });

  it('TurnConflictError → error CONFLICT', async () => {
    const res = new FakeRes();
    await writeTurnStream(res, turn([], new TurnConflictError()), log);
    expect(res.chunks.at(-1)).toMatch(/^event: error\ndata: \{"code":"CONFLICT","message":".+"\}\n\n$/);
  });

  it('lỗi lạ (DB…) → error AI_UNAVAILABLE, không lộ lỗi thô', async () => {
    const res = new FakeRes();
    vi.spyOn(log, 'error').mockImplementation(() => undefined);
    await writeTurnStream(res, turn([], new Error('duplicate key value violates bí mật')), log);
    const last = res.chunks.at(-1)!;
    expect(last).toMatch(/"code":"AI_UNAVAILABLE"/);
    expect(last).not.toContain('bí mật');
    vi.restoreAllMocks();
  });

  it('kết nối đã đóng: không ghi nữa nhưng vẫn đọc hết generator (để finally của nó chạy)', async () => {
    const res = new FakeRes();
    res.destroyed = true;
    let finished = false;
    async function* g(): AsyncGenerator<string, TurnDone, undefined> {
      try {
        yield 'a';
        yield 'b';
        return DONE;
      } finally {
        finished = true;
      }
    }
    await writeTurnStream(res, g(), log);
    expect(res.chunks).toEqual([]);
    expect(finished).toBe(true);
  });
});

// Review T5 lỗi 3: ghi header ném lỗi thì generator vẫn phải được đọc tới hết (finally của nó nhả khóa buổi).
describe('writeTurnStream: ghi header lỗi', () => {
  it('setHeader ném lỗi: vẫn đọc hết generator (khóa được nhả), không ghi sự kiện, vẫn đóng, không ném ra ngoài', async () => {
    const res = new FakeRes();
    res.setHeader = () => {
      throw new Error('ERR_HTTP_HEADERS_SENT');
    };
    vi.spyOn(log, 'error').mockImplementation(() => undefined);
    let released = false;
    async function* g(): AsyncGenerator<string, TurnDone, undefined> {
      try {
        yield 'a';
        return DONE;
      } finally {
        released = true;
      }
    }
    await expect(writeTurnStream(res, g(), log)).resolves.toBeUndefined();
    expect(released).toBe(true);
    expect(res.chunks).toEqual([]);
    expect(res.writableEnded).toBe(true);
    vi.restoreAllMocks();
  });

  it('generator ném lỗi trong lúc đọc bù: vẫn kết thúc bình thường', async () => {
    const res = new FakeRes();
    res.flushHeaders = () => {
      throw new Error('socket');
    };
    vi.spyOn(log, 'error').mockImplementation(() => undefined);
    await expect(writeTurnStream(res, turn(['a'], new AiTurnError('AI_INVALID')), log)).resolves.toBeUndefined();
    expect(res.chunks).toEqual([]);
    vi.restoreAllMocks();
  });
});

describe('abortOnClose', () => {
  class Emitter {
    writableFinished = false;
    private fn: (() => void) | null = null;
    on(_ev: 'close', fn: () => void): this {
      this.fn = fn;
      return this;
    }
    close(): void {
      this.fn?.();
    }
  }

  it('client ngắt trước khi xong → signal bị hủy', () => {
    const res = new Emitter();
    const signal = abortOnClose(res);
    res.close();
    expect(signal.aborted).toBe(true);
  });

  it('đóng sau khi đã gửi xong → không hủy', () => {
    const res = new Emitter();
    const signal = abortOnClose(res);
    res.writableFinished = true;
    res.close();
    expect(signal.aborted).toBe(false);
  });
});
