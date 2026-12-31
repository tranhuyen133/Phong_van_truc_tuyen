'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { RadarChart } from '@/components/ui/radar-chart';
import { SCORE_LABELS, ScoreBadge, scoreLevel } from '@/components/ui/score-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, practiceApi, type Feedback } from '@/lib/api';
import { LANGUAGE_LABEL, TestResults } from '../vong-code/test-results';
import { clock, formatDate, formatScore, levelLabel, messageOf } from './format';
import { loadQuotaOut, QuotaDialog, type QuotaOut } from './quota-dialog';
import { shareOrCopy, shareText } from './share';

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/** /luyen-tap/[id]/nhan-xet — Stitch "Nhận xét buổi luyện với AI", chưa có phân tích giọng nói (spec goc-luyen-tap, giai đoạn 3). */
export function FeedbackView() {
  return (
    <ProtectedPage>
      {(s) => <View session={s} />}
    </ProtectedPage>
  );
}

function View({ session }: { session: AppSession }) {
  const { id } = useParams<{ id: string }>();
  const [fb, setFb] = useState<Feedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const turnRefs = useRef(new Map<number, HTMLLIElement>());

  useEffect(() => {
    let cancelled = false;
    practiceApi
      .feedback(session.token, id)
      .then((f) => !cancelled && setFb(f))
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token, id]);

  if (error) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-gutter-md">
        <Alert tone="error">{error}</Alert>
        <Link href={`/luyen-tap/${id}`} className="inline-flex items-center gap-1 font-label text-label-lg text-primary-text">
          <Icon name="arrow_back" className="text-title-md" />
          Quay lại buổi luyện
        </Link>
      </div>
    );
  }
  if (!fb) return <Skeleton className="mx-auto h-96 w-full max-w-5xl" />;

  const offsets = new Map(fb.turns.map((t) => [t.seq, t.offsetSec]));
  function goToTurn(seq: number) {
    const el = turnRefs.current.get(seq);
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <p className="font-label text-label-sm text-on-surface-variant">Nhận xét buổi luyện</p>
        <div className="flex items-start justify-between gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">
            {fb.trackName} · {levelLabel(fb.level)}
          </h1>
          <Badge tone="success">Hoàn thành</Badge>
        </div>
        <p className="font-body text-body-sm text-on-surface-variant">
          {fb.problemTitle && <>Đề bài: {fb.problemTitle} · </>}
          {formatDate(fb.createdAt)}
          {fb.durationSec !== null && <> · Thời lượng {clock(fb.durationSec)}</>}
        </p>
      </div>

      <Actions session={session} fb={fb} />

      <div className="grid items-start gap-gutter-lg lg:grid-cols-[2fr_3fr]">
        <section
          aria-label="Điểm tổng buổi luyện"
          className="flex flex-col gap-gutter-md rounded-lg border border-outline-strong bg-accent-container p-gutter-lg text-on-accent-container"
        >
          <div className="flex items-start justify-between gap-gutter-sm">
            <div>
              <p className="font-label text-label-sm">Điểm tổng buổi luyện</p>
              <p className="flex items-baseline gap-1">
                <span className="font-display text-display-lg">{formatScore(fb.averageScore)}</span>
                <span className="font-mono text-mono-md">/ 4</span>
              </p>
            </div>
            <Badge tone="accent">{SCORE_LABELS[scoreLevel(fb.averageScore)].label}</Badge>
          </div>
          {/* Màn 51: khổ hẹp dùng thanh ngang cho dễ đọc, từ 640px dùng biểu đồ mạng nhện. */}
          <ul aria-label="Điểm từng tiêu chí" className="flex flex-col gap-3 sm:hidden">
            {fb.ratings.map((r) => (
              <li key={r.criterionKey} className="flex flex-col gap-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-body text-body-md">{r.name}</span>
                  <span className="font-mono text-mono-md">{r.score}/4</span>
                </span>
                <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-surface-container">
                  <span
                    data-bar
                    className={cn('block h-full rounded-full', r.score >= 3 ? 'bg-primary' : 'bg-accent')}
                    style={{ width: `${(r.score / 4) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
          <div className="hidden sm:block">
            <RadarChart
              title="Điểm theo tiêu chí"
              axes={fb.ratings.map((r) => ({ key: r.criterionKey, label: r.name, value: r.score }))}
            />
          </div>
          <p className="font-body text-body-sm">
            Trung bình trên {fb.ratings.length} tiêu chí. Thang: 1 chưa đạt · 2 cần cải thiện · 3 đạt · 4 tốt.
          </p>
        </section>

        <Card aria-labelledby="tieu-chi" className="p-gutter-lg">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-outline pb-gutter-sm">
            <h2 id="tieu-chi" className="font-headline text-headline-md text-on-surface">
              Từng tiêu chí
            </h2>
            {fb.ratings.some((r) => r.turnSeq !== null) && (
              <p className="font-body text-body-sm text-on-surface-variant">Bấm mốc giờ để xem đoạn hội thoại đó</p>
            )}
          </div>
          <div className="divide-y divide-outline">
            {fb.ratings.map((r) => {
              const at = r.turnSeq === null ? undefined : offsets.get(r.turnSeq);
              return (
                <article key={r.criterionKey} className="flex flex-col gap-gutter-sm py-gutter-md last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-title text-title-md text-on-surface">{r.name}</h3>
                      {r.turnSeq !== null && at !== undefined && (
                        <button
                          type="button"
                          aria-label={`Xem đoạn hội thoại lúc ${clock(at)}`}
                          onClick={() => goToTurn(r.turnSeq ?? 0)}
                          className="inline-flex items-center gap-1 rounded-sm bg-primary-container px-2 py-1 font-mono text-mono-sm text-primary-text hover:underline"
                        >
                          <Icon name="schedule" className="text-label-lg" />
                          {clock(at)}
                        </button>
                      )}
                    </div>
                    <ScoreBadge score={r.score} />
                  </div>
                  <p className="font-body text-body-md text-on-surface">{r.reason}</p>
                  {r.evidence && (
                    <blockquote className="border-l-4 border-outline pl-gutter-md font-body text-body-sm text-on-surface-variant">
                      “{r.evidence}”
                    </blockquote>
                  )}
                </article>
              );
            })}
          </div>
        </Card>
      </div>

      <section aria-labelledby="cai-thien" className="flex flex-col gap-gutter-md">
        <h2 id="cai-thien" className="font-headline text-headline-md text-on-surface">
          Việc cần cải thiện
        </h2>
        <ol aria-label="Việc cần cải thiện" className="grid gap-gutter-md md:grid-cols-3">
          {fb.improvements.map((s, i) => (
            <li key={s} className="flex gap-gutter-md rounded-lg border border-outline bg-surface-container p-gutter-lg">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-md border border-outline-strong bg-accent font-headline text-headline-md text-on-accent"
              >
                {i + 1}
              </span>
              <span className="font-body text-body-md text-on-surface">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <Card className="flex flex-col gap-gutter-sm p-gutter-lg">
        <h2 id="diem-manh" className="flex items-center gap-2 font-title text-title-md text-on-surface">
          <Icon name="thumb_up" className="text-title-md text-success" />
          Điểm mạnh
        </h2>
        <ul aria-labelledby="diem-manh" className="flex list-disc flex-col gap-1 pl-5 font-body text-body-md text-on-surface">
          {fb.strengths.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Card>

      {fb.submission && (
        <section aria-label="Bài nộp" className="flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">{fb.referenceSolution ? 'So sánh code' : 'Bài nộp'}</h2>
          <div className={cn('grid gap-gutter-md', fb.referenceSolution && 'lg:grid-cols-2')}>
            <CodeBlock title="Code của bạn" language={LANGUAGE_LABEL[fb.submission.language]} code={fb.submission.code} />
            {fb.referenceSolution && (
              <CodeBlock
                title="Lời giải tham khảo"
                language={LANGUAGE_LABEL[fb.referenceSolution.language]}
                code={fb.referenceSolution.code}
              />
            )}
          </div>
          <Card className="p-gutter-lg">
            <TestResults passed={fb.submission.passed} total={fb.submission.total} results={fb.submission.results} />
          </Card>
        </section>
      )}

      {fb.turns.length > 0 && (
        <Card aria-labelledby="hoi-thoai" className="p-gutter-lg">
          <h2 id="hoi-thoai" className="border-b border-outline pb-gutter-sm font-headline text-headline-md text-on-surface">
            Xem lại hội thoại
          </h2>
          <ol className="divide-y divide-outline">
            {fb.turns.map((t) => (
              <li
                key={t.seq}
                tabIndex={-1}
                ref={(el) => {
                  if (el) turnRefs.current.set(t.seq, el);
                  else turnRefs.current.delete(t.seq);
                }}
                className="flex flex-col gap-1 rounded-sm py-gutter-md focus:bg-primary-container focus:outline-2 focus:outline-primary sm:flex-row sm:gap-gutter-md"
              >
                <span className="w-16 shrink-0 font-mono text-mono-sm text-on-surface-variant sm:pt-1">{clock(t.offsetSec)}</span>
                <div className="min-w-0">
                  <p className={cn('font-label text-label-sm', t.speaker === 'AI' ? 'text-primary-text' : 'text-on-surface')}>
                    {t.speaker === 'AI' ? 'Người phỏng vấn AI' : `${session.user.name} (Bạn)`}
                  </p>
                  <p className="font-body text-body-md break-words whitespace-pre-wrap text-on-surface">{t.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:justify-end">
        <Link href="/luyen-tap" className={`${LINK} border border-outline bg-surface-container text-on-surface`}>
          Về danh sách buổi
        </Link>
        <Link href="/luyen-tap/thiet-lap" className={`${LINK} bg-primary text-on-primary`}>
          <Icon name="add" className="text-title-md" />
          Luyện buổi mới
        </Link>
      </div>
    </div>
  );
}

function CodeBlock({ title, language, code }: { title: string; language: string; code: string }) {
  return (
    <figure aria-label={title} className="flex min-w-0 flex-col overflow-hidden rounded-lg bg-code-surface text-on-code-surface">
      <figcaption className="flex items-center justify-between gap-2 border-b border-on-surface-variant px-gutter-md py-2">
        <span className="font-label text-label-lg">{title}</span>
        <span className="font-mono text-mono-sm">{language}</span>
      </figcaption>
      <pre tabIndex={0} className="max-h-96 overflow-auto p-gutter-md font-mono text-mono-md">
        <code>{code}</code>
      </pre>
    </figure>
  );
}

/** Luyện lại (hỏi trước vì tốn một lượt) và chia sẻ kết quả. */
function Actions({ session, fb }: { session: AppSession; fb: Feedback }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [quotaOut, setQuotaOut] = useState<QuotaOut | null>(null);
  const label = fb.mode === 'CODE' ? 'Luyện lại câu này' : 'Luyện lại buổi này';

  async function retry() {
    setAsking(false);
    setBusy(true);
    setError(null);
    try {
      const created = await practiceApi.retry(session.token, fb.sessionId);
      router.push(`/luyen-tap/${created.id}`);
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.status === 429) setQuotaOut((await loadQuotaOut(session.token, err)).out);
      else setError(messageOf(err));
    }
  }

  async function share() {
    setError(null);
    setNotice('');
    const result = await shareOrCopy(shareText(fb));
    if (result === 'copied') setNotice('Đã chép kết quả, bạn dán vào nơi muốn chia sẻ nhé.');
    if (result === 'failed') setError('Không chép được kết quả. Trình duyệt đang chặn quyền chép.');
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:flex-wrap">
        <Button variant="secondary" size="lg" loading={busy} onClick={() => setAsking(true)}>
          <Icon name="replay" className="text-title-md" />
          {label}
        </Button>
        <Button variant="secondary" size="lg" onClick={() => void share()}>
          <Icon name="share" className="text-title-md" />
          Chia sẻ kết quả
        </Button>
      </div>
      <p role="status" className="font-body text-body-sm text-on-surface-variant">
        {notice}
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      <Dialog
        open={asking}
        title={`${label}?`}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Để sau
            </Button>
            <Button onClick={() => void retry()}>Luyện lại</Button>
          </>
        }
      >
        <p>
          {fb.mode === 'CODE' ? 'Mở buổi mới với đúng đề này.' : 'Mở buổi mới cùng vị trí, cấp độ và số câu; AI có thể hỏi câu khác.'}{' '}
          Buổi mới tính một lượt của hôm nay, nhận xét cũ vẫn còn.
        </p>
      </Dialog>
      <QuotaDialog out={quotaOut} onClose={() => setQuotaOut(null)} />
    </div>
  );
}
