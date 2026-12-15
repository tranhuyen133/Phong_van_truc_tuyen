import type { Logger } from '@nestjs/common';
import { AiTurnError } from '../ai/ai.service.js';
import { TurnConflictError, type TurnDone } from './practice.errors.js';

/** Phần response mà bộ ghi SSE cần (Express Response thỏa), để unit test dùng bản giả. */
export interface SseResponse {
  status(code: number): unknown;
  setHeader(name: string, value: string): unknown;
  flushHeaders(): void;
  write(chunk: string): boolean;
  end(): unknown;
  readonly writableEnded: boolean;
  readonly destroyed: boolean;
}

const UNAVAILABLE = new AiTurnError('AI_UNAVAILABLE').message;

/**
 * Tín hiệu hủy khi client ngắt kết nối (spec Q6). `close` cũng phát khi response xong bình thường: lúc đó không hủy.
 * Tạo trước khi kiểm tra buổi để client ngắt sớm cũng không gọi AI.
 */
export function abortOnClose(res: { on(event: 'close', fn: () => void): unknown; readonly writableFinished: boolean }): AbortSignal {
  const ac = new AbortController();
  res.on('close', () => {
    if (!res.writableFinished) ac.abort();
  });
  return ac.signal;
}

/**
 * FR-07 spec Q3: ghi một lượt AI thành SSE trên POST (`@Sse()` chỉ cho GET). Mọi kiểm tra trả mã HTTP phải xong TRƯỚC khi
 * gọi hàm này. Luôn đọc `turn` tới hết (review T3+T4 Nhẹ 10): `finally` của generator chạy, nên khóa buổi được nhả và
 * `ai_usage` được ghi kể cả khi client đã ngắt. Sau `done` hoặc `error` thì đóng.
 */
export async function writeTurnStream(
  res: SseResponse,
  turn: AsyncGenerator<string, TurnDone, undefined>,
  log: Logger,
): Promise<void> {
  let headersSent = false;
  let finished = false; // generator đã return hoặc ném: finally của nó đã chạy
  const send = (event: 'delta' | 'done' | 'error', data: unknown): void => {
    if (!headersSent || res.destroyed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  try {
    // Review T5 lỗi 3: ghi header nằm trong try. Lỗi ở đây vẫn rơi xuống finally, nơi generator được đọc bù tới hết.
    res.status(200);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();
    headersSent = true;
    for (;;) {
      let r: IteratorResult<string, TurnDone>;
      try {
        r = await turn.next();
      } catch (e) {
        finished = true;
        throw e;
      }
      if (r.done) {
        finished = true;
        send('done', r.value);
        break;
      }
      send('delta', { text: r.value });
    }
  } catch (e) {
    if (!headersSent) {
      log.error(`Không mở được stream: ${e instanceof Error ? e.name : 'unknown'}`);
    } else if (e instanceof AiTurnError) {
      // CANCELLED: client đã ngắt, không còn ai nghe.
      if (e.code !== 'CANCELLED') send('error', { code: e.code, message: e.message });
    } else if (e instanceof TurnConflictError) {
      send('error', { code: e.code, message: e.message });
    } else {
      // Lỗi lạ (DB…): không lộ lỗi thô cho client, không ghi nội dung vào log.
      log.error(`Lượt stream lỗi ngoài dự kiến: ${e instanceof Error ? e.name : 'unknown'}`);
      send('error', { code: 'AI_UNAVAILABLE', message: UNAVAILABLE });
    }
  } finally {
    // Đọc bù tới hết (không gửi gì): finally của generator nhả khóa buổi và ghi ai_usage.
    while (!finished) {
      try {
        finished = (await turn.next()).done === true;
      } catch {
        finished = true;
      }
    }
    try {
      if (!res.writableEnded) res.end();
    } catch {
      // Socket đã hỏng: không còn gì để làm.
    }
  }
}
