'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { practiceApi, type SessionDetail, type Turn } from '@/lib/api';
import { CodeRoom } from '../vong-code/code-room';
import { levelLabel, messageOf } from './format';

/** /luyen-tap/[id] — phòng luyện dạng chat (màn còn thiếu trong Stitch, dựng theo hệ thống thiết kế). */
export function PracticeRoom() {
  return (
    <ProtectedPage>
      {(s) => <Room session={s} />}
    </ProtectedPage>
  );
}

function Room({ session }: { session: AppSession }) {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [sendError, setSendError] = useState<{ message: string; text: string } | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    practiceApi
      .get(session.token, id)
      .then((d) => {
        if (cancelled) return;
        if (d.status === 'COMPLETED') router.replace(`/luyen-tap/${id}/nhan-xet`);
        setDetail(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(messageOf(err));
      });
    return () => {
      cancelled = true;
    };
  }, [session.token, id, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ block: 'end' });
  }, [detail, pending]);

  async function send(answer: string) {
    const clean = answer.trim();
    if (!clean || pending) return;
    setPending(clean);
    setSendError(null);
    setText('');
    try {
      const next = await practiceApi.answer(session.token, id, clean);
      setPending(null);
      if (next.status === 'COMPLETED') {
        router.replace(`/luyen-tap/${id}/nhan-xet`);
        return;
      }
      setDetail(next);
    } catch (err) {
      setPending(null);
      setText(clean);
      setSendError({ message: messageOf(err), text: clean });
    }
  }

  async function end() {
    setEnding(true);
    try {
      const done = await practiceApi.end(session.token, id);
      router.replace(done.status === 'COMPLETED' ? `/luyen-tap/${id}/nhan-xet` : '/luyen-tap');
    } catch (err) {
      setEnding(false);
      setConfirmEnd(false);
      setSendError({ message: messageOf(err), text });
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

  const open = detail.status === 'IN_PROGRESS';
  const closing = detail.turns.at(-1)?.kind === 'CLOSING';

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
        {open && (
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
        {pending && <Bubble turn={{ speaker: 'USER', kind: 'ANSWER', text: pending }} />}
        {pending && (
          <li role="status" className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
            <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            AI đang suy nghĩ…
          </li>
        )}
      </ol>

      {sendError && (
        <Alert tone="error">
          <p>{sendError.message}</p>
          {!closing && sendError.text && (
            <Button variant="secondary" size="sm" className="mt-2" onClick={() => void send(sendError.text)}>
              Thử lại
            </Button>
          )}
        </Alert>
      )}

      {open && closing && (
        <Alert tone="info">
          AI đã kết thúc phần hỏi. Bấm <strong>Kết thúc buổi</strong> để nhận nhận xét.
        </Alert>
      )}

      {open && !closing && (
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
            disabled={pending !== null}
          />
          <div className="flex justify-end">
            <Button type="submit" disabled={!text.trim() || pending !== null}>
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

function Bubble({ turn }: { turn: Pick<Turn, 'speaker' | 'kind' | 'text'> }) {
  const ai = turn.speaker === 'AI';
  return (
    <li className={cn('flex gap-gutter-sm', ai ? 'justify-start' : 'justify-end')}>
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
