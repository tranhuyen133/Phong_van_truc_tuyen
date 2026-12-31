'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { codeApi, practiceApi, type CodeProblem, type RunOutcome, type SessionDetail, type Turn, type TurnDone } from '@/lib/api';
import { levelLabel, messageOf } from '../luyen-tap/format';
import { CodeEditor } from './code-editor';
import { LANGUAGE_LABEL, TestResults } from './test-results';

type Tab = 'de' | 'code' | 'trao-doi';

const DIFFICULTY = { EASY: 'Dễ', MEDIUM: 'Trung bình', HARD: 'Khó' } as const;
/** Spec vong-code: nhắc ở 5 phút cuối. */
const WARN_MS = 5 * 60_000;

/** Bản nháp theo id buổi (spec: tải lại trang không mất code; nộp xong thì xóa). */
function draftKey(id: string) {
  return `vong-code:nhap:${id}`;
}

function readDraft(id: string): string | null {
  try {
    return sessionStorage.getItem(draftKey(id));
  } catch {
    return null;
  }
}

function formatRemaining(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Phòng vòng code (spec vong-code, bố cục theo Stitch màn 35, bỏ video, ghi chú phỏng vấn viên, tín hiệu gian lận).
 * Desktop: đề | editor + kết quả | trao đổi. Điện thoại: ba tab.
 * Luồng: chạy thử (test công khai) → nộp một lần (cả test ẩn) → `/opening` (AI hỏi về code, stream) → `/answers` → `/end`.
 */
export function CodeRoom({ session, initial }: { session: AppSession; initial: SessionDetail }) {
  const router = useRouter();
  const id = initial.id;
  const token = session.token;
  const [detail, setDetail] = useState(initial);
  const [problem, setProblem] = useState<CodeProblem | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const codeRef = useRef('');
  const [outcome, setOutcome] = useState<RunOutcome | null>(null);
  const [submitted, setSubmitted] = useState(false);
  /** Bản nháp đang nằm trong trình duyệt (ghi lỗi thì false, để không báo "Đã lưu tạm" sai). */
  const [draftSaved, setDraftSaved] = useState(false);
  const [runsUsed, setRunsUsed] = useState(0);
  const [busy, setBusy] = useState<'run' | 'submit' | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [tab, setTab] = useState<Tab>('code');
  const [now, setNow] = useState(() => Date.now());

  // Trao đổi với AI sau khi nộp.
  const [aiText, setAiText] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [chatError, setChatError] = useState<{ message: string; retry: () => void } | null>(null);
  const asked = useRef(false);
  const autoFired = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const changeCode = useCallback(
    (v: string) => {
      codeRef.current = v;
      setCode(v);
      try {
        sessionStorage.setItem(draftKey(id), v);
        setDraftSaved(true);
      } catch {
        setDraftSaved(false);
        // Trình duyệt chặn lưu trữ: vẫn viết code được, chỉ không giữ được khi tải lại.
      }
    },
    [id],
  );

  /** Sau lượt AI: buổi đã chấm thì sang nhận xét, không thì tải lại buổi để có lượt đã lưu. */
  const afterTurn = useCallback(
    async (done: TurnDone) => {
      if (done.sessionStatus === 'COMPLETED') {
        router.replace(`/luyen-tap/${id}/nhan-xet`);
        return;
      }
      setDetail(await practiceApi.get(token, id));
    },
    [router, id, token],
  );

  const ask = useCallback(async () => {
    setChatError(null);
    setAiText('');
    try {
      const done = await practiceApi.opening(token, id, (t) => setAiText((p) => (p ?? '') + t));
      await afterTurn(done);
    } catch (err) {
      setChatError({ message: messageOf(err), retry: () => void ask() });
    } finally {
      setAiText(null);
    }
  }, [token, id, afterTurn]);

  const submit = useCallback(
    async (auto: boolean) => {
      setConfirmSubmit(false);
      setBusy('submit');
      setRunError(null);
      try {
        const o = await codeApi.submit(token, id, codeRef.current);
        setOutcome(o);
        setSubmitted(true);
        setAutoSubmitted(auto);
        setTab('trao-doi');
        try {
          sessionStorage.removeItem(draftKey(id));
        } catch {
          // Không xóa được nháp cũng không sao: đã nộp thì phòng hiện code đã nộp.
        }
        asked.current = true;
        void ask();
      } catch (err) {
        setRunError(messageOf(err));
      } finally {
        setBusy(null);
      }
    },
    [token, id, ask],
  );

  // Tải đề. Code ban đầu: bài đã nộp > bản nháp > lần chạy thử gần nhất > code khởi đầu.
  useEffect(() => {
    let cancelled = false;
    codeApi
      .problem(token, id)
      .then((p) => {
        if (cancelled) return;
        setProblem(p);
        setRunsUsed(p.runsUsed);
        if (p.submission) {
          codeRef.current = p.submission.code;
          setCode(p.submission.code);
          setOutcome(p.submission);
          setSubmitted(true);
          setTab('trao-doi');
        } else {
          const draft = readDraft(id);
          setDraftSaved(draft !== null);
          const start = draft ?? p.lastRunCode ?? p.starterCode;
          codeRef.current = start;
          setCode(start);
          if (p.lastRun) setOutcome(p.lastRun);
        }
      })
      .catch((err: unknown) => !cancelled && setLoadError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [token, id]);

  // Đã nộp mà AI chưa hỏi (tải lại trang giữa chừng, hay lần trước AI lỗi): hỏi lại.
  useEffect(() => {
    if (!problem?.submission || asked.current || detail.status !== 'IN_PROGRESS') return;
    if (detail.turns.some((t) => t.speaker === 'AI')) return;
    asked.current = true;
    void ask();
  }, [problem, detail, ask]);

  // Đồng hồ: chỉ hiển thị; hết giờ mà chưa nộp thì tự nộp một lần.
  useEffect(() => {
    if (submitted) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [submitted]);

  const remaining = problem ? new Date(problem.deadlineAt).getTime() - now : Infinity;
  useEffect(() => {
    // Buổi đã dừng (bỏ dở, đã kết thúc) thì không tự nộp: backend sẽ trả 409.
    if (!problem || submitted || busy || remaining > 0 || autoFired.current || detail.status !== 'IN_PROGRESS') return;
    autoFired.current = true;
    void submit(true);
  }, [problem, submitted, busy, remaining, submit, detail.status]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ block: 'end' });
  }, [detail, aiText, pendingAnswer]);

  async function run() {
    setBusy('run');
    setRunError(null);
    try {
      const o = await codeApi.run(token, id, codeRef.current);
      setOutcome(o);
      setRunsUsed((n) => n + 1);
    } catch (err) {
      setRunError(messageOf(err));
    } finally {
      setBusy(null);
    }
  }

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || pendingAnswer !== null) return;
    setPendingAnswer(clean);
    setAnswer('');
    setChatError(null);
    setAiText('');
    try {
      const done = await practiceApi.answerStream(token, id, clean, (t) => setAiText((p) => (p ?? '') + t));
      await afterTurn(done);
    } catch (err) {
      setAnswer(clean);
      setChatError({ message: messageOf(err), retry: () => void send(clean) });
    } finally {
      setPendingAnswer(null);
      setAiText(null);
    }
  }

  async function end() {
    setEnding(true);
    try {
      const done = await practiceApi.end(token, id);
      router.replace(done.status === 'COMPLETED' ? `/luyen-tap/${id}/nhan-xet` : '/luyen-tap');
    } catch (err) {
      setEnding(false);
      setConfirmEnd(false);
      setRunError(messageOf(err));
    }
  }

  function onSubmitAnswer(e: FormEvent) {
    e.preventDefault();
    void send(answer);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void send(answer);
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
  if (!problem) return <Skeleton className="mx-auto h-96 w-full" />;

  const open = detail.status === 'IN_PROGRESS';
  const hasAiTurn = detail.turns.some((t) => t.speaker === 'AI');
  const closing = detail.turns.at(-1)?.kind === 'CLOSING';
  const outOfRuns = runsUsed >= problem.runsLimit;
  const language = problem.language;
  const show = (t: Tab) => (tab === t ? 'flex' : 'hidden lg:flex');

  return (
    <div className="flex w-full flex-col gap-gutter-md">
      {/* Chia ngang từ lg: ở khổ máy tính bảng tiêu đề dài chiếm chỗ làm nút "Kết thúc buổi" xuống dòng. */}
      <header className="flex flex-col gap-gutter-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-md text-on-surface">{detail.track.nameVi} · Vòng code</h1>
          <p className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{levelLabel(detail.level)}</Badge>
            <Badge tone="neutral">{detail.language === 'vi' ? 'Tiếng Việt' : 'English'}</Badge>
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {!submitted && open && (
            <span
              role="timer"
              aria-label="Thời gian còn lại"
              className={cn(
                'inline-flex items-center gap-1 whitespace-nowrap rounded-sm border px-2 py-1 font-mono text-mono-md',
                remaining <= WARN_MS ? 'border-error bg-error-container text-on-error-container' : 'border-outline bg-surface-container-low text-on-surface',
              )}
            >
              <Icon name="timer" className="text-title-md" />
              {formatRemaining(remaining)}
            </span>
          )}
          {open && (
            <Button variant="secondary" size="sm" className="whitespace-nowrap" onClick={() => setConfirmEnd(true)}>
              <Icon name="stop_circle" className="text-title-md" />
              Kết thúc buổi
            </Button>
          )}
        </div>
      </header>

      {detail.status === 'ABANDONED' && (
        <Alert tone="warning">
          Buổi vòng code này đã dừng (kết thúc khi chưa nộp bài, hoặc bỏ dở quá 24 giờ), nên không có nhận xét.{' '}
          <Link href="/luyen-tap/thiet-lap" className="font-label text-primary-text underline">
            Luyện buổi mới
          </Link>
        </Alert>
      )}
      {open && !submitted && remaining > 0 && remaining <= WARN_MS && (
        <Alert tone="warning">Còn dưới 5 phút. Hết giờ, bài sẽ được tự nộp với code đang có.</Alert>
      )}
      {autoSubmitted && <Alert tone="info">Hết giờ, bài đã được tự nộp với code đang có.</Alert>}

      <div className="flex flex-col gap-gutter-sm lg:hidden">
        <p className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
          <Icon name="computer" className="text-title-md" />
          Nên dùng máy tính cho vòng code
        </p>
        <SegmentedControl<Tab>
          label="Phần của phòng code"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'de', label: 'Đề' },
            { value: 'code', label: 'Code' },
            { value: 'trao-doi', label: 'Trao đổi' },
          ]}
        />
      </div>

      <div className="grid gap-gutter-md lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)_minmax(280px,340px)]">
        {/* Đề */}
        <section aria-label="Đề bài" className={cn(show('de'), 'flex-col gap-gutter-md rounded-lg border border-outline bg-surface-container p-gutter-md')}>
          <div className="flex items-start justify-between gap-2">
            <h2 className="font-headline text-title-md text-on-surface">{problem.title}</h2>
            <Badge tone={problem.difficulty === 'EASY' ? 'success' : problem.difficulty === 'HARD' ? 'error' : 'accent'}>
              {DIFFICULTY[problem.difficulty]}
            </Badge>
          </div>
          <p className="whitespace-pre-wrap font-body text-body-md text-on-surface">{problem.bodyMd}</p>
          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-lg text-on-surface">Test công khai</h3>
            <ul className="flex flex-col gap-2">
              {problem.publicTests.map((t, i) => (
                <li key={i} className="grid grid-cols-2 gap-2 rounded-md border border-outline bg-surface-container-low px-3 py-2">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Input</span>
                    <pre className="whitespace-pre-wrap break-all font-mono text-mono-sm text-on-surface">{t.input}</pre>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">Output</span>
                    <pre className="whitespace-pre-wrap break-all font-mono text-mono-sm text-on-surface">{t.expectedOutput}</pre>
                  </div>
                </li>
              ))}
            </ul>
            <p className="font-body text-body-sm text-on-surface-variant">
              Cùng {problem.hiddenTestCount} test ẩn, chỉ chạy khi nộp bài.
            </p>
          </div>
        </section>

        {/* Editor + kết quả */}
        <div className={cn(show('code'), 'min-w-0 flex-col gap-gutter-md')}>
          <div className="flex flex-col overflow-hidden rounded-lg border border-outline-strong bg-code-surface">
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <Badge tone="neutral">{LANGUAGE_LABEL[language]}</Badge>
              {!submitted && open && draftSaved && <Badge tone="success">Đã lưu tạm</Badge>}
              {submitted && (
                <span className="flex items-center gap-1 font-label text-label-sm text-on-code-surface">
                  <Icon name="lock" className="text-title-md" />
                  Đã nộp, code bị khóa
                </span>
              )}
            </div>
            <div className="h-[420px] lg:h-[480px]">
              <CodeEditor label="Code của bạn" value={code} onChange={changeCode} language={language} readOnly={submitted || !open} />
            </div>
          </div>

          {!submitted && open && (
            <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
              <span className="font-body text-body-sm text-on-surface-variant">
                Đã chạy {runsUsed}/{problem.runsLimit} lần
              </span>
              <div className="flex gap-gutter-sm">
                <Button variant="secondary" onClick={() => void run()} disabled={busy !== null || outOfRuns}>
                  <Icon name="play_arrow" className="text-title-md" />
                  {busy === 'run' ? 'Đang chạy…' : 'Chạy thử'}
                </Button>
                <Button onClick={() => setConfirmSubmit(true)} disabled={busy !== null}>
                  <Icon name="task_alt" className="text-title-md" />
                  {busy === 'submit' ? 'Đang nộp…' : 'Nộp bài'}
                </Button>
              </div>
            </div>
          )}

          {runError && <Alert tone="error">{runError}</Alert>}

          {outcome ? (
            <section aria-label="Kết quả" className="flex flex-col gap-gutter-sm">
              <h3 className="font-label text-label-lg text-on-surface">{outcome.kind === 'SUBMIT' ? 'Kết quả bài nộp' : 'Kết quả chạy thử'}</h3>
              <TestResults passed={outcome.passed} total={outcome.total} results={outcome.results} />
            </section>
          ) : (
            open && (
              <p className="font-body text-body-sm text-on-surface-variant">
                Bấm <strong>Chạy thử</strong> để chạy code với test công khai.
              </p>
            )
          )}
        </div>

        {/* Trao đổi */}
        <section aria-label="Trao đổi" className={cn(show('trao-doi'), 'min-w-0 flex-col gap-gutter-md rounded-lg border border-outline bg-surface-container p-gutter-md')}>
          <h2 className="font-label text-label-lg text-on-surface">Trao đổi với người phỏng vấn</h2>
          {!submitted ? (
            <p className="font-body text-body-sm text-on-surface-variant">
              Nộp bài để người phỏng vấn AI hỏi về code của bạn: cách làm, độ phức tạp, trường hợp đặc biệt.
            </p>
          ) : (
            <>
              <ol className="flex flex-col gap-gutter-sm" aria-label="Hội thoại">
                {detail.turns.map((t) => (
                  <Bubble key={t.seq} turn={t} />
                ))}
                {pendingAnswer && <Bubble turn={{ speaker: 'USER', kind: 'ANSWER', text: pendingAnswer }} />}
                {aiText !== null &&
                  (aiText === '' ? (
                    <li role="status" className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
                      <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      AI đang đọc code của bạn…
                    </li>
                  ) : (
                    <Bubble turn={{ speaker: 'AI', kind: 'QUESTION', text: aiText }} />
                  ))}
              </ol>

              {chatError && (
                <Alert tone="error">
                  <p>{chatError.message}</p>
                  <Button variant="secondary" size="sm" className="mt-2" onClick={chatError.retry}>
                    Thử lại
                  </Button>
                </Alert>
              )}

              {open && closing && (
                <Alert tone="info">
                  AI đã kết thúc phần hỏi. Bấm <strong>Kết thúc buổi</strong> để nhận nhận xét.
                </Alert>
              )}

              {open && hasAiTurn && !closing && (
                <form onSubmit={onSubmitAnswer} className="flex flex-col gap-gutter-sm">
                  <TextArea
                    label="Câu trả lời của bạn"
                    hideLabel
                    placeholder="Gõ câu trả lời… (Ctrl + Enter để gửi)"
                    rows={3}
                    maxLength={4000}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    onKeyDown={onKeyDown}
                    disabled={pendingAnswer !== null || aiText !== null}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" disabled={!answer.trim() || pendingAnswer !== null || aiText !== null}>
                      <Icon name="send" className="text-title-md" />
                      Gửi
                    </Button>
                  </div>
                </form>
              )}
            </>
          )}
          <div ref={bottomRef} />
        </section>
      </div>

      <Dialog
        open={confirmSubmit}
        title="Nộp bài?"
        onClose={() => setConfirmSubmit(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmSubmit(false)}>
              Làm tiếp
            </Button>
            <Button onClick={() => void submit(false)}>Nộp bài</Button>
          </>
        }
      >
        Bài được chấm với cả test ẩn. Nộp xong bạn không sửa hay chạy lại code được; người phỏng vấn AI sẽ hỏi về code bạn đã nộp.
      </Dialog>

      <Dialog
        open={confirmEnd}
        title="Kết thúc buổi luyện?"
        onClose={() => setConfirmEnd(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmEnd(false)}>
              Tiếp tục
            </Button>
            <Button loading={ending} onClick={() => void end()}>
              {submitted ? 'Kết thúc và chấm điểm' : 'Kết thúc buổi luyện'}
            </Button>
          </>
        }
      >
        {submitted
          ? 'AI sẽ chấm dựa trên code đã nộp và những câu bạn đã trả lời.'
          : 'Bạn chưa nộp bài: buổi sẽ dừng và không có nhận xét. Buổi vẫn tính vào số buổi hôm nay.'}
      </Dialog>
    </div>
  );
}

function Bubble({ turn }: { turn: Pick<Turn, 'speaker' | 'kind' | 'text'> }) {
  const ai = turn.speaker === 'AI';
  return (
    <li className={cn('flex gap-gutter-sm', ai ? 'justify-start' : 'justify-end')}>
      <div
        className={cn(
          'max-w-[90%] whitespace-pre-wrap rounded-lg px-3 py-2 font-body text-body-md',
          ai ? 'border border-outline bg-surface-container-low text-on-surface' : 'bg-primary text-on-primary',
        )}
      >
        <span className="sr-only">{ai ? 'Người phỏng vấn: ' : 'Bạn: '}</span>
        {turn.kind === 'FOLLOW_UP' && <span className="mb-1 block font-label text-label-sm text-on-surface-variant">Hỏi tiếp</span>}
        {turn.text}
      </div>
    </li>
  );
}
