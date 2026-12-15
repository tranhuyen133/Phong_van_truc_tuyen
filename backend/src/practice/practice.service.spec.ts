import { ConflictException } from '@nestjs/common';
import type { StreamTurnResult } from '../ai/ai.service.js';
import { PracticeService } from './practice.service.js';
import { SessionLocks } from './session-locks.js';

// Review T5 (2026-12-15): đọc buổi → lấy khóa → phải đọc lại. Prisma giả giữ trạng thái trong bộ nhớ, có "cổng" để một lần
// đọc lấy ảnh chụp cũ rồi chờ: mô phỏng yêu cầu khác đổi buổi giữa lúc đọc và lúc lấy khóa.

type Turn = {
  id: string;
  seq: number;
  speaker: 'AI' | 'USER';
  kind: 'QUESTION' | 'FOLLOW_UP' | 'ANSWER' | 'CLOSING';
  questionIndex: number;
  text: string;
  createdAt: Date;
};

const U = 'u1';
const S = '00000000-0000-4000-8000-000000000001';

function turn(seq: number, speaker: Turn['speaker'], kind: Turn['kind'], questionIndex = 1): Turn {
  return { id: `t${seq}`, seq, speaker, kind, questionIndex, text: `lượt ${seq}`, createdAt: new Date() };
}

function makeWorld(turns: Turn[]) {
  const state = {
    id: S,
    userId: U,
    trackId: 'tr',
    level: 'fresher',
    language: 'vi' as const,
    mainQuestionCount: 3,
    jdText: null,
    status: 'IN_PROGRESS' as 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED',
    startedAt: new Date(),
    endedAt: null as Date | null,
    track: { id: 'tr', slug: 'backend', nameVi: 'Backend', nameEn: 'Backend' },
    turns,
  };
  const snapshot = () => ({ ...state, track: { ...state.track }, turns: state.turns.map((t) => ({ ...t })) });
  let gate: Promise<void> | null = null;
  const prisma = {
    practiceSession: {
      findFirst: vi.fn(async () => {
        const snap = snapshot(); // đọc trước, rồi mới chờ: ảnh chụp cũ
        if (gate) {
          const g = gate;
          gate = null;
          await g;
        }
        return snap;
      }),
      findFirstOrThrow: vi.fn(async () => ({
        ...snapshot(),
        track: { ...state.track, criteria: [{ key: 'communication', nameVi: 'Giao tiếp', nameEn: 'Comm', description: 'd' }] },
      })),
      update: vi.fn(async ({ data }: { data: { status?: typeof state.status; endedAt?: Date } }) => {
        if (data.status) state.status = data.status;
        if (data.endedAt) state.endedAt = data.endedAt;
        return snapshot();
      }),
    },
    practiceFeedback: { create: vi.fn(async () => ({})) },
    practiceTurn: {
      createMany: vi.fn(async ({ data }: { data: Omit<Turn, 'id' | 'createdAt'>[] }) => {
        for (const d of data) state.turns.push({ ...d, id: `t${d.seq}`, createdAt: new Date() });
        return { count: data.length };
      }),
    },
    $transaction: vi.fn(async (arg: unknown) => (Array.isArray(arg) ? Promise.all(arg) : arg)),
  };
  const scoreResult = { ratings: [{ criterionKey: 'communication', score: 3, reason: 'r', evidence: 'e' }], strengths: ['a'], improvements: ['1', '2', '3'] };
  async function* noTurn(): AsyncGenerator<string, StreamTurnResult, undefined> {
    yield 'x';
    return { action: 'NEXT', text: 'x' };
  }
  const ai = {
    isOverBudget: vi.fn(async () => false),
    streamTurn: vi.fn(async () => noTurn()),
    nextTurn: vi.fn(async () => ({ action: 'NEXT_QUESTION', text: 'Câu tiếp?' })),
    scoreSession: vi.fn(async () => scoreResult),
  };
  const locks = new SessionLocks();
  const service = new PracticeService(prisma as never, ai as never, locks, {} as never, { dailyLimitFor: async () => 3 } as never);
  /** Lần findFirst kế tiếp lấy ảnh chụp ngay rồi chờ tới khi gọi hàm trả về. */
  const holdNextLoad = (): (() => void) => {
    let open!: () => void;
    gate = new Promise<void>((r) => (open = r));
    return open;
  };
  return { state, prisma, ai, locks, service, holdNextLoad };
}

const opts = () => ({ signal: new AbortController().signal, receivedAt: Date.now() });
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('Lỗi 1: sau khi lấy khóa phải đọc lại buổi', () => {
  it('/end hai lần (lần sau đọc buổi trước khi lần đầu chấm xong): chỉ chấm một lần, lần sau trả COMPLETED', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION'), turn(2, 'USER', 'ANSWER'), turn(3, 'AI', 'QUESTION', 2)]);
    const open = w.holdNextLoad();
    const late = w.service.end(U, S); // đọc ảnh chụp IN_PROGRESS rồi chờ
    await flush();
    const first = await w.service.end(U, S);
    expect(first.status).toBe('COMPLETED');
    open();
    const second = await late;
    expect(second.status).toBe('COMPLETED');
    expect(w.ai.scoreSession).toHaveBeenCalledTimes(1);
    expect(w.prisma.practiceFeedback.create).toHaveBeenCalledTimes(1);
  });

  it('/end chen đúng lúc câu trả lời đầu vừa lưu: chấm (COMPLETED), không đánh dấu ABANDONED', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION')]);
    const open = w.holdNextLoad();
    const end = w.service.end(U, S); // ảnh chụp: chưa có câu trả lời
    await flush();
    w.state.turns.push(turn(2, 'USER', 'ANSWER'), turn(3, 'AI', 'FOLLOW_UP'));
    open();
    const r = await end;
    expect(r.status).toBe('COMPLETED');
    expect(w.ai.scoreSession).toHaveBeenCalledTimes(1);
  });

  it('answerStream chen sau /end: 409, không gọi AI', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION')]);
    const open = w.holdNextLoad();
    const ans = w.service.answerStream(U, S, { text: 'Trả lời' }, opts());
    await flush();
    w.state.status = 'COMPLETED';
    open();
    await expect(ans).rejects.toBeInstanceOf(ConflictException);
    expect(w.ai.streamTurn).not.toHaveBeenCalled();
  });

  it('answerStream khi lượt cuối đã đổi (câu trả lời khác vừa được lưu): 409, không gọi AI', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION')]);
    const open = w.holdNextLoad();
    const ans = w.service.answerStream(U, S, { text: 'Trả lời' }, opts());
    await flush();
    w.state.turns.push(turn(2, 'USER', 'ANSWER'), turn(3, 'AI', 'FOLLOW_UP'));
    open();
    await expect(ans).rejects.toBeInstanceOf(ConflictException);
    expect(w.ai.streamTurn).not.toHaveBeenCalled();
  });

  it('openingStream khi câu đầu vừa được lưu bởi yêu cầu khác: 409, không gọi AI', async () => {
    const w = makeWorld([]);
    const open = w.holdNextLoad();
    const op = w.service.openingStream(U, S, opts());
    await flush();
    w.state.turns.push(turn(1, 'AI', 'QUESTION'));
    open();
    await expect(op).rejects.toBeInstanceOf(ConflictException);
    expect(w.ai.streamTurn).not.toHaveBeenCalled();
  });

  it('các ca trên đều nhả khóa (lấy lại được ngay)', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION')]);
    const open = w.holdNextLoad();
    const ans = w.service.answerStream(U, S, { text: 'Trả lời' }, opts());
    await flush();
    w.state.status = 'COMPLETED';
    open();
    await ans.catch(() => undefined);
    expect(w.locks.acquire(S)).not.toBeNull();
  });
});

describe('Lỗi 2 (TAM-FR07): nhánh JSON cũ answer() lấy cùng khóa buổi', () => {
  it('đang có khóa (chấm ở /end hoặc lượt stream): 409, không gọi AI', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION')]);
    w.locks.acquire(S);
    await expect(w.service.answer(U, S, { text: 'Trả lời' })).rejects.toBeInstanceOf(ConflictException);
    expect(w.ai.nextTurn).not.toHaveBeenCalled();
  });

  it('xong thì nhả khóa', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION')]);
    await w.service.answer(U, S, { text: 'Trả lời' });
    expect(w.locks.acquire(S)).not.toBeNull();
  });
});

describe('Lỗi 5: thông báo 409', () => {
  it('answers khi chưa có câu đầu (stream và JSON): "Câu hỏi đầu đang được tạo"', async () => {
    const w = makeWorld([]);
    await expect(w.service.answerStream(U, S, { text: 'a' }, opts())).rejects.toThrow(/Câu hỏi đầu đang được tạo/);
    await expect(w.service.answer(U, S, { text: 'a' })).rejects.toThrow(/Câu hỏi đầu đang được tạo/);
    expect(w.ai.streamTurn).not.toHaveBeenCalled();
  });

  it('/end khi buổi đang có lượt AI dở: thông báo chung, không nói "Đang chấm"', async () => {
    const w = makeWorld([turn(1, 'AI', 'QUESTION'), turn(2, 'USER', 'ANSWER'), turn(3, 'AI', 'QUESTION', 2)]);
    w.locks.acquire(S);
    const err = await w.service.end(U, S).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as Error).message).toMatch(/chưa xong/);
    expect((err as Error).message).not.toMatch(/Đang chấm/);
  });
});
