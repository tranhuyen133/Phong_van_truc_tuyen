import { ConsoleLogger, INestApplication, Logger } from '@nestjs/common';
import { Test as NestTest } from '@nestjs/testing';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { aiConfigFromEnv } from '../src/ai/ai-config.js';
import { AiProvider, type AiRequest, type AiResponse, type AiStreamRequest, type TurnStreamEvent } from '../src/ai/ai.provider.js';
import { AI_CONFIG } from '../src/ai/ai.service.js';
import { FakeAiProvider } from '../src/ai/fake-ai.provider.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// FR-07 T5: API stream + gọi lại an toàn (spec buoi-luyen-chu, mục "Stream lượt AI (FR-07)", tiêu chí "Bổ sung cho FR-07").
// Chỉ kiểm luồng mới: POST /practice-sessions?opening=later, /opening, answers có Accept: text/event-stream, /end gọi lại.
// Cần Postgres đã migrate + seed. Email tiền tố riêng 'fr07-e2e-' (auth.e2e-spec dọn 'e2e-' khi chạy song song).

// ===== Nhà cung cấp AI giả có kịch bản =====

/** Kịch bản cho MỘT lời gọi streamTurn: phát `start`, các mẩu chữ thô (kể cả dòng ACTION), rồi kết thúc theo `end`. */
interface StreamScript {
  chunks: string[];
  /** Dừng trước mẩu thứ `gateAfter` (đếm từ 0) tới khi `gate` xong (vẫn nghe tín hiệu hủy). */
  gateAfter?: number;
  gate?: Promise<void>;
  /** usage: xong bình thường; throw: lỗi mạng; hang: treo tới khi bị hủy. */
  end: 'usage' | 'throw' | 'hang';
}

function abortError(): Error {
  const e = new Error('Lời gọi AI giả đã bị hủy.');
  e.name = 'AbortError';
  return e;
}

/** Chờ `p`, nhưng ném AbortError ngay khi `signal` bị hủy. */
function untilOrAbort(p: Promise<void>, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => reject(abortError());
    signal.addEventListener('abort', onAbort, { once: true });
    p.then(
      () => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      },
      (e: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

const never = (): Promise<void> => new Promise<void>(() => undefined);

class ScriptedAiProvider extends AiProvider {
  readonly streamCalls: { req: AiStreamRequest; signal: AbortSignal }[] = [];
  completeCalls = 0;
  /** Đặt để làm "chấm chậm": complete() chờ promise này rồi mới trả. */
  completeGate: Promise<void> | null = null;
  private readonly scripts: StreamScript[] = [];
  private readonly base = new FakeAiProvider();

  reset(): void {
    this.scripts.length = 0;
    this.completeGate = null;
  }

  /** Kịch bản cho các lời gọi streamTurn kế tiếp (theo thứ tự). Hết kịch bản thì dùng FakeAiProvider mặc định. */
  queue(...scripts: StreamScript[]): void {
    this.scripts.push(...scripts);
  }

  async complete(req: AiRequest): Promise<AiResponse> {
    this.completeCalls++;
    if (this.completeGate) await this.completeGate;
    return this.base.complete(req);
  }

  async *streamTurn(req: AiStreamRequest, signal: AbortSignal): AsyncGenerator<TurnStreamEvent> {
    this.streamCalls.push({ req, signal });
    const s = this.scripts.shift();
    if (!s) {
      yield* this.base.streamTurn(req, signal);
      return;
    }
    yield { type: 'start', model: 'fake', inputTokens: 500 };
    for (let i = 0; i < s.chunks.length; i++) {
      if (s.gate && s.gateAfter === i) await untilOrAbort(s.gate, signal);
      if (signal.aborted) throw abortError();
      yield { type: 'text', text: s.chunks[i] };
    }
    if (s.end === 'throw') throw new Error('AI giả: lỗi mạng theo kịch bản');
    if (s.end === 'hang') await untilOrAbort(never(), signal);
    yield { type: 'usage', outputTokens: 50 };
  }
}

/** Cắt chữ thô thành mẩu `n` ký tự (cắt cả giữa dòng ACTION). */
function chop(raw: string, n = 5): string[] {
  const out: string[] = [];
  for (let i = 0; i < raw.length; i += n) out.push(raw.slice(i, i + n));
  return out;
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function waitUntil(cond: () => boolean | Promise<boolean>, timeoutMs = 3000): Promise<void> {
  const start = Date.now();
  while (!(await cond())) {
    if (Date.now() - start > timeoutMs) throw new Error('Hết giờ chờ điều kiện');
    await sleep(10);
  }
}

// ===== Đọc SSE =====

interface SseEvent {
  event: string;
  data: Record<string, unknown>;
}

/** Tách thân SSE thành các sự kiện `event: <tên>\ndata: <JSON một dòng>\n\n`. */
function parseSse(body: string): SseEvent[] {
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

interface SseResult {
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
function readText(res: unknown, cb: ParseCallback): void {
  const stream = res as TextStream;
  let d = '';
  stream.setEncoding('utf8');
  stream.on('data', (c) => {
    d += c ?? '';
  });
  stream.on('end', () => cb(null, d));
}

function toSseResult(res: request.Response): SseResult {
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

describe('FR-07: API stream + gọi lại an toàn (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let port = 0;
  const fake = new ScriptedAiProvider();
  const stamp = Date.now();
  const password = 'Matkhau@123';
  const PREFIX = 'fr07-e2e-';

  beforeAll(async () => {
    const mod = await NestTest.createTestingModule({ imports: [AppModule] })
      .overrideProvider(AiProvider)
      .useValue(fake)
      .overrideProvider(AI_CONFIG)
      .useValue({ ...aiConfigFromEnv(process.env), turnTimeouts: { firstTokenMs: 300, totalMs: 800 } })
      .compile();
    app = mod.createNestApplication();
    configureApp(app);
    // Nghe cổng thật: ca "client đóng kết nối" dùng http.request thô.
    await app.listen(0, '127.0.0.1');
    port = ((app.getHttpServer() as unknown as http.Server).address() as AddressInfo).port;
    prisma = mod.get(PrismaService);
  });

  beforeEach(() => fake.reset());

  afterAll(async () => {
    const users = await prisma.user.findMany({ where: { email: { startsWith: PREFIX } }, select: { id: true } });
    await prisma.aiUsage.deleteMany({ where: { userId: { in: users.map((u) => u.id) } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await app.close();
  });

  /** App đang nhận yêu cầu: app chung, hoặc app "chạm trần" trong ca trần ngân sách. */
  let via: INestApplication<App> | null = null;
  const httpReq = () => request((via ?? app).getHttpServer());
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  interface U {
    token: string;
    id: string;
  }

  let backendTrackId = '';

  async function consentedUser(tag: string): Promise<U> {
    const res = await httpReq()
      .post('/auth/register')
      .send({ email: `${PREFIX}${tag}-${stamp}@test.vn`, name: `Người ${tag}`, password, ageConfirmed: true })
      .expect(201);
    const u: U = { token: res.body.accessToken as string, id: res.body.user.id as string };
    await prisma.user.update({ where: { id: u.id }, data: { emailVerifiedAt: new Date() } });
    await httpReq().post('/me/consent').set(auth(u.token)).expect(200);
    if (!backendTrackId) {
      const tracks = await httpReq().get('/tracks').set(auth(u.token)).expect(200);
      backendTrackId = (tracks.body as { slug: string; id: string }[]).find((t) => t.slug === 'backend')!.id;
    }
    return u;
  }

  const body = (over: Record<string, unknown> = {}) => ({
    trackId: backendTrackId,
    level: 'fresher',
    language: 'vi',
    mainQuestionCount: 3,
    ...over,
  });

  const LONG =
    'Mình dùng Redis làm cache cho API danh sách sản phẩm, đặt TTL 5 phút và xóa cache khi admin sửa sản phẩm, nhờ vậy thời gian phản hồi giảm từ 800ms xuống 120ms.';

  async function usedToday(u: U): Promise<number> {
    const q = await httpReq().get('/me/practice-quota').set(auth(u.token)).expect(200);
    return q.body.usedToday as number;
  }

  const usageCount = (userId: string) => prisma.aiUsage.count({ where: { userId } });

  async function createLater(u: U, over: Record<string, unknown> = {}): Promise<string> {
    const res = await httpReq().post('/practice-sessions?opening=later').set(auth(u.token)).send(body(over)).expect(201);
    return res.body.id as string;
  }

  async function openSse(id: string, token: string): Promise<SseResult> {
    const res = await httpReq()
      .post(`/practice-sessions/${id}/opening`)
      .set(auth(token))
      .buffer(true)
      .parse(readText);
    return toSseResult(res);
  }

  async function answerSse(id: string, token: string, text: string): Promise<SseResult> {
    const res = await httpReq()
      .post(`/practice-sessions/${id}/answers`)
      .set(auth(token))
      .set('Accept', 'text/event-stream')
      .send({ text })
      .buffer(true)
      .parse(readText);
    return toSseResult(res);
  }

  /** Gửi yêu cầu nhưng không chờ: trả promise kết quả (supertest chỉ chạy khi gọi end/then). */
  function startAsync(fn: () => Promise<SseResult>): Promise<SseResult> {
    const p = fn();
    p.catch(() => undefined);
    return p;
  }

  async function getSession(id: string, token: string) {
    const res = await httpReq().get(`/practice-sessions/${id}`).set(auth(token)).expect(200);
    return res.body as {
      status: string;
      turns: { seq: number; speaker: string; kind: string; questionIndex: number; text: string }[];
    };
  }

  /** Tạo buổi (không AI) rồi stream câu đầu bằng bản giả mặc định. */
  async function openFirst(u: U, over: Record<string, unknown> = {}): Promise<{ id: string; done: Record<string, unknown> }> {
    const id = await createLater(u, over);
    const r = await openSse(id, u.token);
    expect(r.status).toBe(200);
    expect(r.done).toBeDefined();
    return { id, done: r.done! };
  }

  /** Đi tới lượt CLOSING bằng stream: câu trả lời dài nên bản giả chọn NEXT, tới câu chính cuối thì CLOSE. */
  async function playToClosing(u: U, over: Record<string, unknown> = {}) {
    const { id } = await openFirst(u, over);
    const dones: Record<string, unknown>[] = [];
    for (let i = 0; i < 6; i++) {
      const r = await answerSse(id, u.token, LONG);
      expect(r.status).toBe(200);
      expect(r.done).toBeDefined();
      dones.push(r.done!);
      if (r.done!.kind === 'CLOSING') break;
    }
    return { id, dones };
  }

  const expectJsonError = (r: SseResult, status: number) => {
    expect(r.status).toBe(status);
    expect(r.contentType).toMatch(/application\/json/);
    expect(r.json).toMatchObject({ statusCode: status, message: expect.anything() });
    expect(r.events).toHaveLength(0);
    // 404 phải là "không tìm thấy buổi", không phải route chưa tồn tại ("Cannot POST ...").
    expect(String(r.json?.message)).not.toMatch(/^Cannot (POST|GET)/);
  };

  // ===== Tạo buổi không gọi AI =====

  describe('POST /practice-sessions?opening=later', () => {
    it('POST /practice-sessions hợp lệ trả 201, turns: [], không gọi AI (số dòng ai_usage không đổi)', async () => {
      const u = await consentedUser('later');
      const before = await usedToday(u);
      const calls = fake.streamCalls.length;
      const completes = fake.completeCalls;
      const res = await httpReq().post('/practice-sessions?opening=later').set(auth(u.token)).send(body()).expect(201);
      expect(res.body).toMatchObject({ id: expect.any(String), status: 'IN_PROGRESS', turns: [] });
      expect(await usageCount(u.id)).toBe(0);
      expect(fake.streamCalls.length).toBe(calls);
      expect(fake.completeCalls).toBe(completes);
      expect(await usedToday(u)).toBe(before + 1);
    });
  });

  // ===== /opening =====

  describe('POST /practice-sessions/:id/opening', () => {
    it('trả text/event-stream, có ít nhất 2 delta; ghép delta đúng bằng chữ lượt đầu được lưu; done có turnId, kind QUESTION, questionIndex 1, text bằng chữ đã lưu', async () => {
      const u = await consentedUser('open');
      const id = await createLater(u);
      const calls = fake.streamCalls.length;
      const r = await openSse(id, u.token);
      expect(r.status).toBe(200);
      expect(r.contentType.startsWith('text/event-stream')).toBe(true);
      expect(r.cacheControl).toContain('no-cache');
      expect(r.deltas.length).toBeGreaterThanOrEqual(2);
      for (const d of r.deltas) expect(d).not.toMatch(/ACTION/);
      expect(r.events.at(-1)?.event).toBe('done');
      expect(r.events.filter((e) => e.event === 'done')).toHaveLength(1);

      const s = await getSession(id, u.token);
      expect(s.turns).toHaveLength(1);
      expect(s.turns[0]).toMatchObject({ seq: 1, speaker: 'AI', kind: 'QUESTION', questionIndex: 1 });
      expect(r.deltas.join('').trimEnd()).toBe(s.turns[0].text);
      const row = await prisma.practiceTurn.findFirstOrThrow({ where: { sessionId: id, seq: 1 } });
      expect(r.done).toEqual({
        turnId: row.id,
        kind: 'QUESTION',
        questionIndex: 1,
        sessionStatus: 'IN_PROGRESS',
        text: s.turns[0].text,
      });
      expect(fake.streamCalls.length).toBe(calls + 1);
      expect([...fake.streamCalls.at(-1)!.req.allowed]).toEqual(['ASK']);
    });

    it('gọi lại /opening khi đã có câu hỏi đầu: một delta chứa cả câu + done cùng turnId; AI không được gọi, số dòng ai_usage và lượt ngày không đổi', async () => {
      const u = await consentedUser('reopen');
      const { id, done } = await openFirst(u);
      const calls = fake.streamCalls.length;
      const usage = await usageCount(u.id);
      const used = await usedToday(u);

      const r = await openSse(id, u.token);
      expect(r.status).toBe(200);
      expect(r.contentType.startsWith('text/event-stream')).toBe(true);
      expect(r.deltas).toEqual([done.text]);
      expect(r.done).toEqual(done);
      expect(fake.streamCalls.length).toBe(calls);
      expect(await usageCount(u.id)).toBe(usage);
      expect(await usedToday(u)).toBe(used);
    });

    it('hai /opening cùng lúc (lời gọi đầu đang dở): yêu cầu thứ hai 409 JSON trước khi mở stream; lời gọi đầu xong thì gọi lại nhận câu đã lưu', async () => {
      const u = await consentedUser('open-race');
      const id = await createLater(u);
      const gate = deferred();
      fake.queue({ chunks: ['ACTION: ASK\n', 'Chào bạn, ', 'mình hỏi ', 'câu đầu nhé.'], gateAfter: 2, gate: gate.promise, end: 'usage' });
      const calls = fake.streamCalls.length;
      const first = startAsync(() => openSse(id, u.token));
      await waitUntil(() => fake.streamCalls.length > calls);

      const second = await openSse(id, u.token);
      expectJsonError(second, 409);
      gate.resolve();

      const r1 = await first;
      expect(r1.status).toBe(200);
      expect(r1.done).toMatchObject({ kind: 'QUESTION', questionIndex: 1, text: 'Chào bạn, mình hỏi câu đầu nhé.' });
      expect(fake.streamCalls.length).toBe(calls + 1);

      const again = await openSse(id, u.token);
      expect(again.deltas).toEqual(['Chào bạn, mình hỏi câu đầu nhé.']);
      expect(again.done).toEqual(r1.done);
      expect(fake.streamCalls.length).toBe(calls + 1);
    });

    it('answers (stream) gửi khi đang có lời gọi dở cho buổi đó: 409 JSON trước khi mở stream', async () => {
      const u = await consentedUser('ans-race');
      const { id } = await openFirst(u);
      const gate = deferred();
      fake.queue({ chunks: ['ACTION: NEXT\n', 'Câu hai: ', 'bạn kể về ', 'một lỗi khó.'], gateAfter: 2, gate: gate.promise, end: 'usage' });
      const calls = fake.streamCalls.length;
      const first = startAsync(() => answerSse(id, u.token, LONG));
      await waitUntil(() => fake.streamCalls.length > calls);

      const second = await answerSse(id, u.token, 'Câu trả lời khác gửi chen vào');
      expectJsonError(second, 409);
      gate.resolve();

      const r1 = await first;
      expect(r1.status).toBe(200);
      expect(r1.done).toMatchObject({ kind: 'QUESTION', questionIndex: 2 });
      const s = await getSession(id, u.token);
      expect(s.turns.map((t) => t.speaker)).toEqual(['AI', 'USER', 'AI']);
      expect(s.turns[1].text).toBe(LONG);
    });

    it('/opening của buổi người khác 404', async () => {
      const a = await consentedUser('open-a');
      const b = await consentedUser('open-b');
      const id = await createLater(b);
      const calls = fake.streamCalls.length;
      expectJsonError(await openSse(id, a.token), 404);
      expect(fake.streamCalls.length).toBe(calls);
    });

    it('/opening của buổi đã kết thúc (ABANDONED, chưa có lượt) 409', async () => {
      const u = await consentedUser('open-ended');
      const id = await createLater(u);
      const ended = await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      expect(ended.body.status).toBe('ABANDONED');
      const calls = fake.streamCalls.length;
      expectJsonError(await openSse(id, u.token), 409);
      expect(fake.streamCalls.length).toBe(calls);
    });

    it('/opening chỉ nhận ASK: AI trả ACTION: NEXT ở opening thì error AI_INVALID', async () => {
      const u = await consentedUser('open-next');
      const id = await createLater(u);
      fake.queue({ chunks: chop('ACTION: NEXT\nChào bạn, câu đầu nhé.'), end: 'usage' });
      const r = await openSse(id, u.token);
      expect(r.status).toBe(200);
      expect(r.error).toMatchObject({ code: 'AI_INVALID', message: expect.any(String) });
      expect(r.done).toBeUndefined();
      expect(r.events.at(-1)?.event).toBe('error');
    });

    it('/opening lỗi AI_UNAVAILABLE: lượt ngày trở về như trước khi tạo buổi, buổi 0 lượt bị xóa (GET 404, gọi lại /opening 404), dòng ai_usage của lời gọi lỗi còn với session_id null', async () => {
      const u = await consentedUser('open-fail');
      const before = await usedToday(u);
      const id = await createLater(u);
      expect(await usedToday(u)).toBe(before + 1);
      fake.queue({ chunks: ['ACTION: ASK\n', 'Chào bạn, ', 'mình bắt '], end: 'throw' });

      const r = await openSse(id, u.token);
      expect(r.status).toBe(200);
      expect(r.error).toMatchObject({ code: 'AI_UNAVAILABLE', message: expect.any(String) });
      expect(r.done).toBeUndefined();

      expect(await usedToday(u)).toBe(before);
      await httpReq().get(`/practice-sessions/${id}`).set(auth(u.token)).expect(404);
      expectJsonError(await openSse(id, u.token), 404);
      const rows = await prisma.aiUsage.findMany({ where: { userId: u.id, purpose: 'TURN' } });
      expect(rows).toHaveLength(1);
      expect(rows[0].sessionId).toBeNull();
    });

    it('/opening lỗi AI_INVALID: lượt ngày trở về như trước khi tạo buổi, buổi bị xóa, dòng ai_usage còn với session_id null', async () => {
      const u = await consentedUser('open-invalid');
      const before = await usedToday(u);
      const id = await createLater(u);
      fake.queue({ chunks: chop('Chào bạn!\nACTION: ASK\nCâu một.'), end: 'usage' });

      const r = await openSse(id, u.token);
      expect(r.error).toMatchObject({ code: 'AI_INVALID' });
      expect(await usedToday(u)).toBe(before);
      await httpReq().get(`/practice-sessions/${id}`).set(auth(u.token)).expect(404);
      expect(await prisma.practiceSession.count({ where: { id } })).toBe(0);
      const rows = await prisma.aiUsage.findMany({ where: { userId: u.id, purpose: 'TURN' } });
      expect(rows).toHaveLength(1);
      expect(rows[0].sessionId).toBeNull();
    });
  });

  // ===== answers stream =====

  describe('POST /practice-sessions/:id/answers (Accept: text/event-stream)', () => {
    it('trả stream; ghép delta = chữ lượt AI được lưu; done.kind đúng với hành động AI chọn; cả ANSWER và lượt AI được lưu', async () => {
      const u = await consentedUser('answer');
      const { id } = await openFirst(u);

      // Câu trả lời ngắn: bản giả chọn FOLLOW_UP.
      const r1 = await answerSse(id, u.token, 'Ngắn');
      expect(r1.status).toBe(200);
      expect(r1.contentType.startsWith('text/event-stream')).toBe(true);
      expect(r1.cacheControl).toContain('no-cache');
      expect([...fake.streamCalls.at(-1)!.req.allowed].sort()).toEqual(['FOLLOW_UP', 'NEXT']);
      let s = await getSession(id, u.token);
      expect(s.turns).toHaveLength(3);
      expect(s.turns[1]).toMatchObject({ seq: 2, speaker: 'USER', kind: 'ANSWER', questionIndex: 1, text: 'Ngắn' });
      expect(s.turns[2]).toMatchObject({ seq: 3, speaker: 'AI', kind: 'FOLLOW_UP', questionIndex: 1 });
      expect(r1.deltas.join('').trimEnd()).toBe(s.turns[2].text);
      for (const d of r1.deltas) expect(d).not.toMatch(/ACTION/);
      const row = await prisma.practiceTurn.findFirstOrThrow({ where: { sessionId: id, seq: 3 } });
      expect(r1.done).toEqual({ turnId: row.id, kind: 'FOLLOW_UP', questionIndex: 1, sessionStatus: 'IN_PROGRESS', text: s.turns[2].text });

      // Kịch bản NEXT cắt nhỏ: lượt QUESTION của câu 2.
      fake.queue({ chunks: chop('ACTION: NEXT\nCâu hai: bạn kể về một lỗi khó đã sửa.', 4), end: 'usage' });
      const r2 = await answerSse(id, u.token, LONG);
      expect(r2.deltas.length).toBeGreaterThanOrEqual(2);
      expect(r2.deltas.join('')).toBe('Câu hai: bạn kể về một lỗi khó đã sửa.');
      s = await getSession(id, u.token);
      expect(s.turns).toHaveLength(5);
      expect(s.turns[3]).toMatchObject({ speaker: 'USER', kind: 'ANSWER', text: LONG });
      expect(s.turns[4]).toMatchObject({ speaker: 'AI', kind: 'QUESTION', questionIndex: 2, text: 'Câu hai: bạn kể về một lỗi khó đã sửa.' });
      expect(r2.done).toMatchObject({ kind: 'QUESTION', questionIndex: 2, sessionStatus: 'IN_PROGRESS', text: s.turns[4].text });
    });

    it('lỗi trước stream là mã HTTP với body JSON { statusCode, message }: 400 câu trả lời rỗng, 404 buổi người khác, 409 buổi đã kết thúc', async () => {
      const u = await consentedUser('ans-err');
      const other = await consentedUser('ans-err-other');
      const { id } = await openFirst(u);
      const calls = fake.streamCalls.length;

      expectJsonError(await answerSse(id, u.token, '   '), 400);
      expectJsonError(await answerSse(id, other.token, LONG), 404);

      await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200); // 0 câu trả lời → ABANDONED
      expectJsonError(await answerSse(id, u.token, LONG), 409);
      expect(fake.streamCalls.length).toBe(calls);
    });

    it('AI lỗi sau 2 delta: error AI_UNAVAILABLE; không lượt mới nào được lưu (cả ANSWER lẫn lượt AI); gửi lại đúng câu trả lời đó thì thành công', async () => {
      const u = await consentedUser('ans-fail');
      const { id } = await openFirst(u);
      fake.queue({ chunks: ['ACTION: FOLLOW_UP\n', 'Bạn nói ', 'rõ hơn '], end: 'throw' });

      const r = await answerSse(id, u.token, 'Ngắn');
      expect(r.status).toBe(200);
      expect(r.deltas).toHaveLength(2);
      expect(r.error).toMatchObject({ code: 'AI_UNAVAILABLE', message: expect.any(String) });
      expect(r.error!.message).not.toMatch(/AI giả|lỗi mạng/);
      expect(r.done).toBeUndefined();
      expect(r.events.at(-1)?.event).toBe('error');
      expect((await getSession(id, u.token)).turns).toHaveLength(1);

      const again = await answerSse(id, u.token, 'Ngắn');
      expect(again.done).toMatchObject({ kind: 'FOLLOW_UP' });
      const s = await getSession(id, u.token);
      expect(s.turns).toHaveLength(3);
      expect(s.turns[1]).toMatchObject({ speaker: 'USER', text: 'Ngắn' });
    });

    it('không có chữ đầu sau giới hạn chờ chữ đầu (bản giả treo trước chữ đầu): error AI_UNAVAILABLE, lời gọi bị hủy', async () => {
      const u = await consentedUser('ans-hang1');
      const { id } = await openFirst(u);
      fake.queue({ chunks: [], end: 'hang' });
      const t0 = Date.now();
      const r = await answerSse(id, u.token, LONG);
      const elapsed = Date.now() - t0;
      expect(r.status).toBe(200);
      expect(r.error).toMatchObject({ code: 'AI_UNAVAILABLE' });
      expect(r.deltas).toHaveLength(0);
      // Giới hạn chữ đầu 300 ms (không phải giới hạn tổng 800 ms).
      expect(elapsed).toBeGreaterThanOrEqual(250);
      expect(elapsed).toBeLessThan(750);
      expect(fake.streamCalls.at(-1)!.signal.aborted).toBe(true);
      expect((await getSession(id, u.token)).turns).toHaveLength(1);
    });

    it('cả lượt quá giới hạn tổng (bản giả treo giữa chừng, đã có delta): error AI_UNAVAILABLE, lời gọi bị hủy', async () => {
      const u = await consentedUser('ans-hang2');
      const { id } = await openFirst(u);
      fake.queue({ chunks: ['ACTION: NEXT\n', 'Câu hai: ', 'bạn kể '], end: 'hang' });
      const t0 = Date.now();
      const r = await answerSse(id, u.token, LONG);
      const elapsed = Date.now() - t0;
      expect(r.status).toBe(200);
      expect(r.deltas.length).toBeGreaterThanOrEqual(1);
      expect(r.error).toMatchObject({ code: 'AI_UNAVAILABLE' });
      expect(elapsed).toBeGreaterThanOrEqual(700);
      expect(elapsed).toBeLessThan(3000);
      expect(fake.streamCalls.at(-1)!.signal.aborted).toBe(true);
      expect((await getSession(id, u.token)).turns).toHaveLength(1);
    });

    it('sai khuôn (dòng đầu sai dạng): error AI_INVALID, không lưu, đúng một dòng ai_usage mới cho lần lỗi, lượt ngày không đổi, gửi lại thì thành công', async () => {
      const u = await consentedUser('ans-invalid');
      const { id } = await openFirst(u);
      const usage = await usageCount(u.id);
      const used = await usedToday(u);
      fake.queue({ chunks: chop('Chào bạn!\nACTION: NEXT\nCâu hai: bạn kể về một lỗi khó.'), end: 'usage' });

      const r = await answerSse(id, u.token, LONG);
      expect(r.status).toBe(200);
      expect(r.error).toMatchObject({ code: 'AI_INVALID', message: expect.any(String) });
      expect(r.done).toBeUndefined();
      for (const d of r.deltas) expect(d).not.toMatch(/Chào bạn!|ACTION/);
      expect((await getSession(id, u.token)).turns).toHaveLength(1);
      expect(await usageCount(u.id)).toBe(usage + 1);
      expect(await usedToday(u)).toBe(used);

      const again = await answerSse(id, u.token, LONG);
      expect(again.done).toMatchObject({ kind: 'QUESTION', questionIndex: 2 });
      expect((await getSession(id, u.token)).turns).toHaveLength(3);
      expect(await usedToday(u)).toBe(used);
    });

    it('lượt đã có 2 câu hỏi tiếp: danh sách hành động không có FOLLOW_UP, và AI trả ACTION: FOLLOW_UP thì AI_INVALID; answers không nhận ASK', async () => {
      const u = await consentedUser('ans-fu');
      const { id } = await openFirst(u);
      const fu = (n: number): StreamScript => ({ chunks: chop(`ACTION: FOLLOW_UP\nHỏi tiếp lần ${n}: cụ thể hơn nhé?`), end: 'usage' });

      fake.queue(fu(1));
      expect((await answerSse(id, u.token, 'Ngắn 1')).done).toMatchObject({ kind: 'FOLLOW_UP', questionIndex: 1 });
      fake.queue(fu(2));
      expect((await answerSse(id, u.token, 'Ngắn 2')).done).toMatchObject({ kind: 'FOLLOW_UP', questionIndex: 1 });
      expect(fake.streamCalls.at(-1)!.req.allowed).toContain('FOLLOW_UP');

      fake.queue(fu(3));
      const r = await answerSse(id, u.token, 'Ngắn 3');
      const allowed = [...fake.streamCalls.at(-1)!.req.allowed];
      expect(allowed).not.toContain('FOLLOW_UP');
      expect(allowed).not.toContain('ASK');
      expect(allowed).toContain('NEXT');
      expect(r.error).toMatchObject({ code: 'AI_INVALID' });
      expect((await getSession(id, u.token)).turns).toHaveLength(5);

      fake.queue({ chunks: chop('ACTION: ASK\nCâu hai nhé.'), end: 'usage' });
      const ask = await answerSse(id, u.token, 'Ngắn 3');
      expect(ask.error).toMatchObject({ code: 'AI_INVALID' });
      expect((await getSession(id, u.token)).turns).toHaveLength(5);
    });

    it('client đóng kết nối giữa chừng: lời gọi AI bị hủy (bản giả nhận tín hiệu hủy), không lưu lượt, đúng một dòng ai_usage cho lời gọi đó', async () => {
      const u = await consentedUser('ans-close');
      const { id } = await openFirst(u);
      const usage = await usageCount(u.id);
      fake.queue({ chunks: ['ACTION: NEXT\n', 'Câu hai: ', 'bạn kể '], end: 'hang' });
      const calls = fake.streamCalls.length;

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const payload = JSON.stringify({ text: LONG });
        const req = http.request(
          {
            host: '127.0.0.1',
            port,
            method: 'POST',
            path: `/practice-sessions/${id}/answers`,
            headers: {
              Authorization: `Bearer ${u.token}`,
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
              Accept: 'text/event-stream',
            },
          },
          (res) => {
            if (res.statusCode !== 200) {
              settled = true;
              res.resume();
              reject(new Error(`Mã trả về ${res.statusCode}`));
              return;
            }
            let buf = '';
            res.setEncoding('utf8');
            res.on('data', (c: string) => {
              buf += c;
              if (!settled && buf.includes('event: delta')) {
                settled = true;
                req.destroy();
                resolve();
              }
            });
            res.on('error', () => undefined);
            res.on('end', () => {
              if (!settled) {
                settled = true;
                reject(new Error('Stream kết thúc trước delta đầu'));
              }
            });
          },
        );
        req.on('error', (e) => {
          if (!settled) {
            settled = true;
            reject(e);
          }
        });
        req.end(payload);
      });

      expect(fake.streamCalls.length).toBe(calls + 1);
      await waitUntil(() => fake.streamCalls.at(-1)!.signal.aborted, 2000);
      await waitUntil(async () => (await usageCount(u.id)) > usage, 2000);
      await sleep(200);
      expect(fake.streamCalls.at(-1)!.signal.aborted).toBe(true);
      expect(await usageCount(u.id)).toBe(usage + 1);
      expect((await getSession(id, u.token)).turns).toHaveLength(1);
    });
  });

  // ===== Xóa buổi không trả lượt =====

  describe('xóa buổi', () => {
    it('xóa buổi (đã có hay chưa có lượt) không làm giảm số lượt ngày đã dùng (FR-05)', async () => {
      const u = await consentedUser('del');
      const empty = await createLater(u);
      const { id: withTurns } = await openFirst(u);
      const used = await usedToday(u);
      expect(used).toBe(2);
      await httpReq().delete(`/practice-sessions/${empty}`).set(auth(u.token)).expect(204);
      expect(await usedToday(u)).toBe(used);
      await httpReq().delete(`/practice-sessions/${withTurns}`).set(auth(u.token)).expect(204);
      expect(await usedToday(u)).toBe(used);
    });
  });

  // ===== CLOSING và /end =====

  describe('CLOSING và /end gọi lại an toàn', () => {
    it('lượt CLOSING: done.sessionStatus là IN_PROGRESS; sau đó POST .../end trả COMPLETED và có nhận xét', async () => {
      const u = await consentedUser('closing');
      const { id, dones } = await playToClosing(u);
      const last = dones.at(-1)!;
      expect(last).toMatchObject({ kind: 'CLOSING', questionIndex: 3, sessionStatus: 'IN_PROGRESS' });
      expect((await getSession(id, u.token)).status).toBe('IN_PROGRESS');
      expect([...fake.streamCalls.at(-1)!.req.allowed]).toContain('CLOSE');
      expect([...fake.streamCalls.at(-1)!.req.allowed]).not.toContain('NEXT');

      // Gửi câu trả lời sau CLOSING vẫn 409 (JSON, trước stream).
      expectJsonError(await answerSse(id, u.token, 'Thêm'), 409);

      const ended = await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      expect(ended.body.status).toBe('COMPLETED');
      const fb = await httpReq().get(`/practice-sessions/${id}/feedback`).set(auth(u.token)).expect(200);
      expect(fb.body.ratings).toHaveLength(4);
    });

    it('/end gọi lần hai trên buổi COMPLETED: 200, cùng nhận xét, AI không được gọi (dòng ai_usage FEEDBACK vẫn 1)', async () => {
      const u = await consentedUser('end-twice');
      const { id } = await playToClosing(u);
      await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      const fb1 = await httpReq().get(`/practice-sessions/${id}/feedback`).set(auth(u.token)).expect(200);
      const completes = fake.completeCalls;

      const again = await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      expect(again.body.status).toBe('COMPLETED');
      expect(again.body.id).toBe(id);
      const fb2 = await httpReq().get(`/practice-sessions/${id}/feedback`).set(auth(u.token)).expect(200);
      expect(fb2.body).toEqual(fb1.body);
      expect(fake.completeCalls).toBe(completes);
      expect(await prisma.aiUsage.count({ where: { sessionId: id, purpose: 'FEEDBACK' } })).toBe(1);
    });

    it('/end trên buổi ABANDONED: 200', async () => {
      const u = await consentedUser('end-abandoned');
      const id = await createLater(u);
      const first = await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      expect(first.body.status).toBe('ABANDONED');
      const completes = fake.completeCalls;
      const again = await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      expect(again.body.status).toBe('ABANDONED');
      expect(fake.completeCalls).toBe(completes);
    });

    it('hai /end cùng lúc (bản giả chấm chậm): một cái 409, một cái 200, chỉ một lời gọi chấm', async () => {
      const u = await consentedUser('end-race');
      const { id } = await openFirst(u);
      expect((await answerSse(id, u.token, LONG)).done).toBeDefined();
      const gate = deferred();
      fake.completeGate = gate.promise;
      const completes = fake.completeCalls;

      const call = () => {
        const p = httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).then((r) => r);
        p.catch(() => undefined);
        return p;
      };
      const p1 = call();
      const p2 = call();
      await waitUntil(() => fake.completeCalls > completes);
      // Một yêu cầu đang giữ khóa (chờ chấm); yêu cầu kia phải trả ngay 409.
      const firstSettled = await Promise.race([p1, p2]);
      expect(firstSettled.status).toBe(409);
      expect(firstSettled.body).toMatchObject({ statusCode: 409, message: expect.any(String) });
      gate.resolve();
      const statuses = (await Promise.all([p1, p2])).map((r) => r.status).sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);
      expect(fake.completeCalls).toBe(completes + 1);
      expect(await prisma.aiUsage.count({ where: { sessionId: id, purpose: 'FEEDBACK' } })).toBe(1);
      expect((await getSession(id, u.token)).status).toBe('COMPLETED');
    });
  });

  // ===== ai_usage và log =====

  describe('chi phí và log', () => {
    it('mỗi lượt hỏi stream ghi đúng một dòng ai_usage có model của lượt hỏi và latency_first_token_ms ≥ 0; lượt chấm có latency_first_token_ms null', async () => {
      const u = await consentedUser('usage');
      const { id } = await openFirst(u);
      let rows = await prisma.aiUsage.findMany({ where: { sessionId: id, purpose: 'TURN' } });
      expect(rows).toHaveLength(1);
      expect(rows[0].model).toBe('fake');
      expect(rows[0].latencyFirstTokenMs).not.toBeNull();
      expect(rows[0].latencyFirstTokenMs!).toBeGreaterThanOrEqual(0);

      await answerSse(id, u.token, LONG);
      rows = await prisma.aiUsage.findMany({ where: { sessionId: id, purpose: 'TURN' } });
      expect(rows).toHaveLength(2);
      for (const r of rows) {
        expect(r.model).toBe('fake');
        expect(r.latencyFirstTokenMs).not.toBeNull();
        expect(r.latencyFirstTokenMs!).toBeGreaterThanOrEqual(0);
      }

      await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      const fb = await prisma.aiUsage.findMany({ where: { sessionId: id, purpose: 'FEEDBACK' } });
      expect(fb).toHaveLength(1);
      expect(fb[0].latencyFirstTokenMs).toBeNull();
    });

    it('log của một buổi đầy đủ không chứa chữ của câu trả lời, câu hỏi hay JD', async () => {
      const u = await consentedUser('log');
      const ANSWER = 'BI_MAT_TRA_LOI_123 mình dùng Redis làm cache, đo thời gian phản hồi trước và sau khi thêm cache cho API.';
      const JD = 'BI_MAT_JD_456 Tuyển backend Node.js';
      const logs: string[] = [];
      const capture = (...args: unknown[]) => {
        logs.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
      };
      const levels = ['log', 'warn', 'error', 'debug', 'verbose', 'fatal'] as const;
      const spies = [
        ...levels.map((l) => vi.spyOn(Logger.prototype, l).mockImplementation(capture)),
        ...levels.map((l) => vi.spyOn(ConsoleLogger.prototype, l).mockImplementation(capture)),
        ...(['log', 'info', 'warn', 'error', 'debug'] as const).map((l) => vi.spyOn(console, l).mockImplementation(capture)),
      ];
      const aiTexts: string[] = [];
      try {
        const id = await createLater(u, { jdText: JD });
        const o = await openSse(id, u.token);
        expect(o.done).toBeDefined();
        aiTexts.push(String(o.done!.text));
        const a = await answerSse(id, u.token, ANSWER);
        expect(a.done).toBeDefined();
        aiTexts.push(String(a.done!.text));
        await httpReq().post(`/practice-sessions/${id}/end`).set(auth(u.token)).expect(200);
      } finally {
        for (const s of spies) s.mockRestore();
      }
      const all = logs.join('\n');
      expect(all).not.toContain('BI_MAT_TRA_LOI_123');
      expect(all).not.toContain('BI_MAT_JD_456');
      for (const t of aiTexts) expect(all).not.toContain(t);
    });
  });

  // ===== Quyền =====

  describe('quyền', () => {
    it('người A gọi /opening, answers (stream), /end trên buổi của người B: 404', async () => {
      const a = await consentedUser('perm-a');
      const b = await consentedUser('perm-b');
      const empty = await createLater(b);
      const { id } = await openFirst(b);
      const calls = fake.streamCalls.length;
      expectJsonError(await openSse(empty, a.token), 404);
      expectJsonError(await openSse(id, a.token), 404);
      expectJsonError(await answerSse(id, a.token, LONG), 404);
      await httpReq().post(`/practice-sessions/${id}/end`).set(auth(a.token)).expect(404);
      expect(fake.streamCalls.length).toBe(calls);
      expect((await getSession(id, b.token)).turns).toHaveLength(1);
    });
  });

  // Chạm trần nằm trong cấu hình của một app riêng (trần 0: spent >= 0 luôn đúng), không thêm chi phí giả vào DB:
  // file e2e khác chạy song song trên cùng DB, một dòng chi phí lớn làm chúng nhận 503 (CI 2026-12-15).
  describe('trần ngân sách tháng', () => {
    it('chạm trần: /opening và answers (stream) trả 503 JSON trước khi mở stream, AI không được gọi', async () => {
      const u = await consentedUser('budget');
      const later = await createLater(u);
      const { id } = await openFirst(u);
      const mod = await NestTest.createTestingModule({ imports: [AppModule] })
        .overrideProvider(AiProvider)
        .useValue(fake)
        .overrideProvider(AI_CONFIG)
        .useValue({ ...aiConfigFromEnv(process.env), monthlyBudgetUsd: 0 })
        .compile();
      const capped = mod.createNestApplication<INestApplication<App>>();
      configureApp(capped);
      await capped.init();
      try {
        const calls = fake.streamCalls.length;
        via = capped;
        expectJsonError(await openSse(later, u.token), 503);
        expectJsonError(await answerSse(id, u.token, LONG), 503);
        via = null;
        expect(fake.streamCalls.length).toBe(calls);
        expect((await getSession(id, u.token)).turns).toHaveLength(1);
      } finally {
        via = null;
        await capped.close();
      }
    });
  });
});
