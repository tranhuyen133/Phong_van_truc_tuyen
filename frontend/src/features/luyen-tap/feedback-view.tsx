'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ScoreBadge } from '@/components/ui/score-badge';
import { Skeleton } from '@/components/ui/skeleton';
import { practiceApi, type Feedback } from '@/lib/api';
import { LANGUAGE_LABEL, TestResults } from '../vong-code/test-results';
import { formatDate, formatScore, levelLabel, messageOf } from './format';

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/** /luyen-tap/[id]/nhan-xet — Stitch "Nhận xét buổi luyện với AI", bỏ phần giọng nói/code (he-thong-thiet-ke mục 9). */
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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-md">
        <Alert tone="error">{error}</Alert>
        <Link href={`/luyen-tap/${id}`} className="inline-flex items-center gap-1 font-label text-label-lg text-primary-text">
          <Icon name="arrow_back" className="text-title-md" />
          Quay lại buổi luyện
        </Link>
      </div>
    );
  }
  if (!fb) return <Skeleton className="mx-auto h-96 w-full max-w-3xl" />;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <p className="font-label text-label-sm text-on-surface-variant">Nhận xét buổi luyện</p>
        <h1 className="font-headline text-headline-lg text-on-surface">
          {fb.trackName} · {levelLabel(fb.level)}
        </h1>
        <p className="font-body text-body-sm text-on-surface-variant">{formatDate(fb.createdAt)}</p>
      </div>

      <Card className="flex flex-col gap-gutter-md p-gutter-lg sm:flex-row sm:items-center">
        <div className="flex items-baseline gap-1">
          <span className="font-display text-display-lg text-on-surface">{formatScore(fb.averageScore)}</span>
          <span className="font-mono text-mono-md text-on-surface-variant">/ 4</span>
        </div>
        <p className="font-body text-body-md text-on-surface-variant">
          Điểm trung bình trên {fb.ratings.length} tiêu chí. Thang: 1 chưa đạt · 2 cần cải thiện · 3 đạt · 4 tốt.
        </p>
      </Card>

      {fb.submission && (
        // Spec vong-code: khối "Bài nộp" (code chỉ đọc, kết quả test) nằm trên khối tiêu chí.
        <Card aria-label="Bài nộp" className="flex flex-col gap-gutter-md p-gutter-lg">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-headline-md text-on-surface">Bài nộp</h2>
            <span className="font-label text-label-lg text-on-surface-variant">{LANGUAGE_LABEL[fb.submission.language]}</span>
          </div>
          <pre className="max-h-96 overflow-auto rounded-md bg-code-surface p-gutter-md font-mono text-mono-md text-on-code-surface">
            <code>{fb.submission.code}</code>
          </pre>
          <TestResults passed={fb.submission.passed} total={fb.submission.total} results={fb.submission.results} />
        </Card>
      )}

      <section aria-labelledby="tieu-chi" className="flex flex-col gap-gutter-md">
        <h2 id="tieu-chi" className="font-headline text-headline-md text-on-surface">
          Từng tiêu chí
        </h2>
        {fb.ratings.map((r) => (
          <Card key={r.criterionKey} className="p-gutter-lg">
            <article className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-title text-title-md text-on-surface">{r.name}</h3>
                <ScoreBadge score={r.score} />
              </div>
              <p className="font-body text-body-md text-on-surface">{r.reason}</p>
              {r.evidence && (
                <blockquote className="border-l-4 border-outline pl-gutter-md font-body text-body-sm text-on-surface-variant">
                  “{r.evidence}”
                </blockquote>
              )}
            </article>
          </Card>
        ))}
      </section>

      <div className="grid gap-gutter-md md:grid-cols-2">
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
        <Card className="flex flex-col gap-gutter-sm border-outline-strong bg-accent-container p-gutter-lg">
          <h2 id="cai-thien" className="flex items-center gap-2 font-title text-title-md text-on-accent-container">
            <Icon name="flag" className="text-title-md" />
            Việc cần cải thiện
          </h2>
          <ol
            aria-label="Việc cần cải thiện"
            className="flex list-decimal flex-col gap-1 pl-5 font-body text-body-md text-on-accent-container"
          >
            {fb.improvements.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Card>
      </div>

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
