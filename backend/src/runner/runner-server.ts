import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { RunnerBusyError, type RunQueue } from './run-queue.js';
import type { RunResult } from './run-result.js';
import { isSandboxLanguage, LIMITS, type SandboxLanguage } from './sandbox-args.js';

export type Executor = (language: SandboxLanguage, code: string, input: string) => Promise<RunResult>;

interface RunRequest {
  language: SandboxLanguage;
  code: string;
  inputs: string[];
}

const MAX_BODY_BYTES = 2 * 1024 * 1024;

function sameSecret(given: string | undefined, secret: string): boolean {
  if (!given) return false;
  // So hai bản băm cùng độ dài để thời gian so không lộ độ dài/khóa.
  const a = createHash('sha256').update(given).digest();
  const b = createHash('sha256').update(secret).digest();
  return timingSafeEqual(a, b);
}

function parseRequest(raw: string): RunRequest | null {
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  const { language, code, inputs } = v as Record<string, unknown>;
  if (!isSandboxLanguage(language)) return null;
  if (typeof code !== 'string' || code.length === 0 || code.length > LIMITS.codeChars) return null;
  if (!Array.isArray(inputs) || inputs.length === 0 || inputs.length > LIMITS.maxInputs) return null;
  if (!inputs.every((i): i is string => typeof i === 'string' && Buffer.byteLength(i) <= LIMITS.inputBytes)) return null;
  return { language, code, inputs };
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        resolve(null);
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', () => resolve(null));
  });
}

/**
 * Máy chủ runner (spec vong-code, cách B): chỉ `POST /run`, cần header `x-runner-key`.
 * Mỗi yêu cầu chiếm một chỗ trong hàng đợi và chạy lần lượt từng input.
 */
export function createRunnerServer(opts: { secret: string; executor: Executor; queue: RunQueue }): Server {
  return createServer((req, res) => {
    void (async () => {
      if (req.method !== 'POST' || req.url !== '/run') return send(res, 404, { message: 'Not Found' });
      const key = req.headers['x-runner-key'];
      if (!sameSecret(typeof key === 'string' ? key : undefined, opts.secret)) {
        return send(res, 401, { message: 'Unauthorized' });
      }
      const raw = await readBody(req);
      const body = raw === null ? null : parseRequest(raw);
      if (!body) return send(res, 400, { message: 'Yêu cầu không hợp lệ' });
      try {
        const results = await opts.queue.run(async () => {
          const out: RunResult[] = [];
          for (const input of body.inputs) out.push(await opts.executor(body.language, body.code, input));
          return out;
        });
        send(res, 200, { results });
      } catch (err) {
        if (err instanceof RunnerBusyError) return send(res, 503, { message: 'Máy chấm đang bận' });
        console.error('[runner] lỗi khi chạy:', err instanceof Error ? err.message : err);
        send(res, 500, { message: 'Không chạy được code' });
      }
    })();
  });
}
