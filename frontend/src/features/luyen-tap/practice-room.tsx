'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { ABORTED, ApiError, practiceApi, type CreateSessionInput, type SessionDetail, type Turn, type TurnDone } from '@/lib/api';
import { CodeRoom } from '../vong-code/code-room';
import { levelLabel, messageOf, setupKey } from './format';

/** /luyen-tap/[id] — phòng luyện dạng chat (màn còn thiếu trong Stitch, dựng theo hệ thống thiết kế). */
export function PracticeRoom() {
  return (
    <ProtectedPage>
      {(s) => <Room session={s} />}
    </ProtectedPage>
  );
}

/** Thời gian chờ trước khi tải lại buổi hoặc gọi lại `/end` khi server báo 409 (khóa buổi chưa nhả). */
export const RETRY_DELAY_MS = 1500;
/** Số lần tối đa tự thử lại sau 409, rồi mới báo lỗi. */
const MAX_AUTO_RETRY = 5;

export { setupKey };

const AI_INVALID_MESSAGE = 'AI trả lời sai định dạng nên lượt này chưa được lưu. Bạn bấm "Thử lại" nhé.';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function readSetup(id: string, d: SessionDetail): CreateSessionInput {
  try {
    const raw = sessionStorage.getItem(setupKey(id));
    if (raw) return JSON.parse(raw) as CreateSessionInput;
  } catch {
    // Không đọc được: tạo lại từ thông tin buổi (mất JD).
  }
  return { trackId: d.track.id, level: d.level, language: d.language, mainQuestionCount: d.mainQuestionCount };
}

type RoomError = { message: string; retry?: () => void };

function Room({ session }: { session: AppSession }) {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const token = session.token;
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  /** Lượt AI đang hiện dần: null = không có; '' = đang chờ mẩu đầu ("AI đang suy nghĩ"). */
  const [aiText, setAiText] = useState<string | null>(null);
  const [error, setError] = useState<RoomError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [grading, setGrading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<AbortController | null>(null);
  /** Đã bắt đầu tự động một việc cho buổi này (gọi /opening, chấm khi CLOSING): không gọi hai lần. */
  const autoStarted = useRef(false);
  const endingRef = useRef(false);

  const reload = useCallback(async () => {
    const d = await practiceApi.get(token, id);
    if (d.status === 'COMPLETED') {
      router.replace(`/luyen-tap/${id}/nhan-xet`);
      return d;
    }
    setDetail(d);
    return d;
  }, [token, id, router]);

  /** Gọi /end; 409 (khóa chưa nhả) thì đợi rồi gọi lại. */
  const finish = useCallback(async () => {
    setError(null);
    for (let attempt = 0; ; attempt++) {
      try {
        const done = await practiceApi.end(token, id);
        router.replace(done.status === 'COMPLETED' ? `/luyen-tap/${id}/nhan-xet` : '/luyen-tap');
        return;
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && attempt < MAX_AUTO_RETRY) {
          await wait(RETRY_DELAY_MS);
          continue;
        }
        throw err;
      }
    }
  }, [token, id, router]);

  /** CLOSING: AI đã chào kết thúc, tự chấm. */
  const grade = useCallback(async () => {
    setGrading(true);
    try {
      await finish();
    } catch (err) {
      setGrading(false);
      setError({ message: messageOf(err), retry: () => void grade() });
    }
  }, [finish]);

  const afterTurn = useCallback(
    async (done: TurnDone) => {
      if (done.sessionStatus === 'COMPLETED') {
        router.replace(`/luyen-tap/${id}/nhan-xet`);
        return;
      }
      await reload();
      if (done.kind === 'CLOSING') void grade();
    },
    [router, id, reload, grade],
  );

  const recreate = useCallback(
    async (d: SessionDetail) => {
      setError(null);
      try {
        const input = readSetup(id, d);
        const created = await practiceApi.create(token, input);
        try {
          sessionStorage.setItem(setupKey(created.id), JSON.stringify(input));
        } catch {
          // Không lưu được: lần lỗi sau vẫn tạo lại được từ thông tin buổi.
        }
        router.replace(`/luyen-tap/${created.id}`);
      } catch (err) {
        setError({ message: messageOf(err), retry: () => void recreate(d) });
      }
    },
    [token, id, router],
  );

  const open = useCallback(
    async (d: SessionDetail, attempt = 0) => {
      setError(null);
      setAiText('');
      const ac = new AbortController();
      streamRef.current = ac;
      try {
        const done = await practiceApi.opening(token, id, (t) => setAiText((p) => (p ?? '') + t), ac.signal);
        setAiText(null);
        await afterTurn(done);
      } catch (err) {
        setAiText(null);
        if (err instanceof ApiError && err.code === ABORTED) return;
        // 409: một yêu cầu khác (tab khác, lần gọi trước) đang tạo câu đầu: đợi rồi tải lại.
        if (err instanceof ApiError && err.status === 409 && attempt < MAX_AUTO_RETRY) {
          await wait(RETRY_DELAY_MS);
          const again = await reload().catch(() => null);
          if (again && again.status === 'IN_PROGRESS' && again.turns.length === 0) void open(again, attempt + 1);
          return;
        }
        // Server đã xóa buổi 0 lượt và trả lượt ngày: "Thử lại" tạo buổi mới cùng thiết lập.
        setError({ message: `Chưa tạo được câu hỏi đầu. ${messageOf(err)}`, retry: () => void recreate(d) });
      } finally {
        if (streamRef.current === ac) streamRef.current = null;
      }
    },
    [token, id, afterTurn, reload, recreate],
  );

  useEffect(() => {
    let cancelled = false;
    practiceApi
      .get(token, id)
      .then((d) => {
        if (cancelled) return;
        if (d.status === 'COMPLETED') {
          router.replace(`/luyen-tap/${id}/nhan-xet`);
          return;
        }
        setDetail(d);
        if (d.mode === 'CODE' || d.status !== 'IN_PROGRESS' || autoStarted.current) return;
        if (d.turns.length === 0) {
          autoStarted.current = true;
          void open(d);
        } else if (d.turns.at(-1)?.kind === 'CLOSING') {
          autoStarted.current = true;
          void grade();
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(messageOf(err));
      });
    return () => {
      cancelled = true;
    };
  }, [token, id, router, open, grade]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ block: 'end' });
  }, [detail, pending, aiText]);

  async function send(answer: string) {
    const clean = answer.trim();
    if (!clean || pending !== null || aiText !== null) return;
    setPending(clean);
    setError(null);
    setNotice(null);
    setText('');
    setAiText('');
    const ac = new AbortController();
    streamRef.current = ac;
    try {
      const done = await practiceApi.answerStream(token, id, clean, (t) => setAiText((p) => (p ?? '') + t), ac.signal);
      setAiText(null);
      setPending(null);
      await afterTurn(done);
    } catch (err) {
      setAiText(null);
      setPending(null);
      if (err instanceof ApiError && err.code === ABORTED) return;
      if (err instanceof ApiError && (err.status === 409 || err.code === 'CONFLICT')) {
        // Câu đầu đang được tạo, hoặc lượt đã lưu ở yêu cầu khác: đợi rồi tải lại buổi (giữ câu trả lời trong ô).
        setText(clean);
        setNotice(err.messages.join('. '));
        await wait(RETRY_DELAY_MS);
        await reload().catch(() => undefined);
        setNotice(null);
        return;
      }
      setText(clean);
      const message = err instanceof ApiError && err.code === 'AI_INVALID' ? AI_INVALID_MESSAGE : messageOf(err);
      setError({ message, retry: () => void send(clean) });
    } finally {
      if (streamRef.current === ac) streamRef.current = null;
    }
  }

  async function end() {
    if (endingRef.current) return;
    endingRef.current = true;
    setEnding(true);
    // "Kết thúc" giữa stream: hủy lượt đang chạy (server không lưu lượt dở).
    streamRef.current?.abort();
    try {
      await finish();
    } catch (err) {
      endingRef.current = false;
      setEnding(false);
      setConfirmEnd(false);
      setError({ message: messageOf(err) });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(text);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void send(text);
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-md">
        <Alert tone="error">{loadError}</Alert>
        <Link href="/luyen-tap" className="inline-flex items-center gap-1 font-label text-label-lg text-primary-text">
          <Icon name="arrow_back" className="text-title-md" />
          Về danh sách buổi
        </Link>
      </div>
    );
  }
  if (!detail) return <Skeleton className="mx-auto h-96 w-full max-w-3xl" />;
  // Spec vong-code: buổi vòng code có phòng riêng (đề, editor, trao đổi sau khi nộp).
  if (detail.mode === 'CODE') return <CodeRoom session={session} initial={detail} />;

  const inProgress = detail.status === 'IN_PROGRESS';
  const closing = detail.turns.at(-1)?.kind === 'CLOSING';
  const busy = pending !== null || aiText !== null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-md">
      <header className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-md text-on-surface">{detail.track.nameVi}</h1>
          <p className="flex flex-wrap items-center gap-2 font-body text-body-sm text-on-surface-variant">
            <Badge tone="neutral">{levelLabel(detail.level)}</Badge>
            <Badge tone="neutral">{detail.language === 'vi' ? 'Tiếng Việt' : 'English'}</Badge>
            {detail.hasJd && <Badge tone="primary">Theo JD</Badge>}
          </p>
        </div>
        {inProgress && !grading && (
          <Button variant="secondary" size="sm" onClick={() => setConfirmEnd(true)}>
            <Icon name="stop_circle" className="text-title-md" />
            Kết thúc buổi
          </Button>
        )}
      </header>

      <Progress current={detail.currentQuestion} total={detail.mainQuestionCount} />

      <ol className="flex flex-col gap-gutter-md" aria-label="Hội thoại">
        {detail.turns.map((t) => (
          <Bubble key={t.seq} turn={t} />
        ))}
        {pending !== null && <Bubble turn={{ speaker: 'USER', kind: 'ANSWER', text: pending }} />}
        {aiText === '' && <Waiting>AI đang suy nghĩ…</Waiting>}
        {aiText && <Bubble turn={{ speaker: 'AI', kind: 'QUESTION', text: aiText }} live />}
        {grading && <Waiting>Đang chấm điểm buổi luyện…</Waiting>}
      </ol>

      {notice && <Alert tone="info">{notice}</Alert>}

      {error && (
        <Alert tone="error">
          <p>{error.message}</p>
          {error.retry && (
            <Button variant="secondary" size="sm" className="mt-2" onClick={error.retry}>
              Thử lại
            </Button>
          )}
        </Alert>
      )}

      {inProgress && !closing && detail.turns.length > 0 && (
        <form
          onSubmit={onSubmit}
          className="sticky bottom-16 flex flex-col gap-gutter-sm rounded-lg border border-outline bg-surface-container p-gutter-md md:bottom-gutter-md"
        >
          <TextArea
            label="Câu trả lời của bạn"
            hideLabel
            placeholder="Gõ câu trả lời… (Ctrl + Enter để gửi)"
            rows={3}
            maxLength={4000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={busy}
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={!text.trim() || busy}>
              <Icon name="send" className="text-title-md" />
              Gửi
            </Button>
          </div>
        </form>
      )}

      {detail.status === 'ABANDONED' && (
        <Alert tone="warning">
          Buổi luyện này đã dừng (bỏ dở quá 24 giờ hoặc kết thúc khi chưa trả lời câu nào), nên không có nhận xét.{' '}
          <Link href="/luyen-tap/thiet-lap" className="font-label text-primary-text underline">
            Luyện buổi mới
          </Link>
        </Alert>
      )}

      {/* Mốc cuộn nằm dưới ô nhập (ô nhập dính đáy), để tin nhắn mới nhất không bị che.
          Mobile: chừa thêm chiều cao thanh menu dưới (h-16) để ô nhập không bị đẩy lên đè tin nhắn. */}
      <div ref={bottomRef} className="scroll-mb-20 md:scroll-mb-0" />

      <Dialog
        open={confirmEnd}
        title="Kết thúc buổi luyện?"
        onClose={() => setConfirmEnd(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmEnd(false)}>
              Tiếp tục luyện
            </Button>
            <Button loading={ending} onClick={() => void end()}>
              Kết thúc và chấm điểm
            </Button>
          </>
        }
      >
        AI sẽ chấm dựa trên những câu bạn đã trả lời. Bạn không thể trả lời thêm sau khi kết thúc.
      </Dialog>
    </div>
  );
}

function Progress({ current, total }: { current: number; total: number }) {
  const pct = total > 0 ? Math.round((Math.min(current, total) / total) * 100) : 0;
  return (
    <div className="flex items-center gap-gutter-md">
      <span className="whitespace-nowrap font-mono text-mono-sm text-on-surface-variant">
        Câu {Math.min(current, total)}/{total}
      </span>
      <div
        role="progressbar"
        aria-label="Tiến độ buổi luyện"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={Math.min(current, total)}
        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-container-low"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Waiting({ children }: { children: string }) {
  return (
    <li role="status" className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
      <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      {children}
    </li>
  );
}

/** `live`: lượt AI đang hiện dần (chưa lưu), `aria-busy` để trình đọc màn hình đợi đọc khi xong. */
function Bubble({ turn, live = false }: { turn: Pick<Turn, 'speaker' | 'kind' | 'text'>; live?: boolean }) {
  const ai = turn.speaker === 'AI';
  return (
    <li
      className={cn('flex gap-gutter-sm', ai ? 'justify-start' : 'justify-end')}
      {...(live ? { 'data-testid': 'ai-dang-viet', 'aria-busy': true } : {})}
    >
      {ai && (
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full border border-outline-strong bg-accent"
        >
          <Icon name="smart_toy" className="text-title-md text-on-accent" />
        </span>
      )}
      <div
        className={cn(
          'max-w-[85%] whitespace-pre-wrap rounded-lg px-gutter-md py-3 font-body text-body-md',
          ai ? 'border border-outline bg-surface-container text-on-surface' : 'bg-primary text-on-primary',
        )}
      >
        <span className="sr-only">{ai ? 'Người phỏng vấn: ' : 'Bạn: '}</span>
        {turn.kind === 'FOLLOW_UP' && (
          <span className="mb-1 block font-label text-label-sm text-on-surface-variant">Hỏi tiếp</span>
        )}
        {turn.text}
      </div>
    </li>
  );
}
