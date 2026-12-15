import type request from 'supertest';

/**
 * Đọc thân SSE trong e2e (FR-07): dùng chung cho fr07-stream và các file gọi `/opening`, `answers`.
 * Gọi: `.buffer(true).parse(readText)` rồi `toSseResult(res)`.
 */

export interface SseEvent {
  event: string;
  data: Record<string, unknown>;
}

/** Tách thân SSE thành các sự kiện `event: <tên>\ndata: <JSON một dòng>\n\n`. */
export function parseSse(body: string): SseEvent[] {
  return body
    .split('\n\n')
    .map((b) => b.trim())
    .filter((b) => b.length > 0)
    .map((block) => {
      let event = 'message';
      let data = '';
      for (const line of block.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data += line.slice(5).trim();
      }
      return { event, data: JSON.parse(data) as Record<string, unknown> };
    });
}

export interface SseResult {
  status: number;
  contentType: string;
  cacheControl: string;
  raw: string;
  /** Chỉ có khi là stream (200 text/event-stream). */
  events: SseEvent[];
  deltas: string[];
  done: Record<string, unknown> | undefined;
  error: Record<string, unknown> | undefined;
  /** Chỉ có khi là JSON (lỗi trước stream). */
  json: Record<string, unknown> | undefined;
}

type ParseCallback = (err: Error | null, body: unknown) => void;
type TextStream = { setEncoding(e: BufferEncoding): void; on(ev: string, fn: (chunk?: string) => void): void };

/** Đọc toàn bộ thân trả về thành chuỗi (cho cả SSE lẫn JSON lỗi). */
export function readText(res: unknown, cb: ParseCallback): void {
  const stream = res as TextStream;
  let d = '';
  stream.setEncoding('utf8');
  stream.on('data', (c) => {
    d += c ?? '';
  });
  stream.on('end', () => cb(null, d));
}

export function toSseResult(res: request.Response): SseResult {
  const raw = typeof res.body === 'string' ? res.body : '';
  const contentType = String(res.headers['content-type'] ?? '');
  const isStream = contentType.startsWith('text/event-stream');
  const events = isStream ? parseSse(raw) : [];
  let json: Record<string, unknown> | undefined;
  if (contentType.includes('application/json')) json = JSON.parse(raw) as Record<string, unknown>;
  return {
    status: res.status,
    contentType,
    cacheControl: String(res.headers['cache-control'] ?? ''),
    raw,
    events,
    deltas: events.filter((e) => e.event === 'delta').map((e) => String(e.data.text)),
    done: events.find((e) => e.event === 'done')?.data,
    error: events.find((e) => e.event === 'error')?.data,
    json,
  };
}
