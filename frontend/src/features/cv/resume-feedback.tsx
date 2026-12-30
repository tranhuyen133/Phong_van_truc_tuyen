'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { cn } from '@/components/ui/cn';
import {
  ApiError,
  resumeApi,
  savedJobApi,
  type CvAiQuota,
  type ResumeDetail,
  type ResumeReview,
  type ReviewCategory,
  type SavedJob,
} from '@/lib/api';
import { formatDate, messageOf } from '../luyen-tap/format';
import { splitHighlights } from './review-highlight';
import { SavedJobSelect } from './saved-job-select';

/** Tên và màu từng loại góp ý (chỉ token). Thứ tự = thứ tự nhãn đếm ở đầu trang. */
const CATEGORIES: { key: ReviewCategory; label: string; tone: BadgeTone; mark: string }[] = [
  { key: 'VAGUE', label: 'Câu mơ hồ', tone: 'accent', mark: 'bg-accent-container text-on-accent-container' },
  { key: 'TYPO', label: 'Lỗi chính tả', tone: 'error', mark: 'bg-error-container text-on-error-container' },
  { key: 'MISSING_METRIC', label: 'Thiếu số liệu', tone: 'primary', mark: 'bg-primary-container text-on-primary-container' },
  { key: 'JD_MISMATCH', label: 'Không khớp JD', tone: 'neutral', mark: 'bg-surface-container-low text-on-surface' },
];
const CATEGORY = Object.fromEntries(CATEGORIES.map((c) => [c.key, c])) as Record<ReviewCategory, (typeof CATEGORIES)[number]>;

const MAX_JD = 5000;
const BACK = 'inline-flex items-center gap-1 font-label text-label-lg text-primary-text hover:underline';
const SELECT = 'h-10 rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';

/** Trang /cv/[id]/gop-y (FR-40, màn 18): AI góp ý từng câu trong CV, không chấm điểm. */
export function ResumeFeedbackPage() {
  const { id } = useParams<{ id: string }>();
  /** JD chọn sẵn (nút "Đối chiếu CV", "Chấm" ở /cv). */
  const jobId = useSearchParams().get('jd') ?? undefined;
  return <ProtectedPage>{(s) => <ResumeFeedback token={s.token} id={id} jobId={jobId} />}</ProtectedPage>;
}

export function ResumeFeedback({ token, id, jobId }: { token: string; id: string; jobId?: string }) {
  const [resume, setResume] = useState<ResumeDetail | null>(null);
  const [reviews, setReviews] = useState<ResumeReview[] | null>(null);
  const [quota, setQuota] = useState<CvAiQuota | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [jd, setJd] = useState('');
  const [jobs, setJobs] = useState<SavedJob[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const marks = useRef(new Map<number, HTMLElement>());
  const historyId = useId();

  useEffect(() => {
    let cancelled = false;
    Promise.all([resumeApi.get(token, id), resumeApi.reviews(token, id)])
      .then(([r, list]) => {
        if (cancelled) return;
        setResume(r);
        setReviews(list.items);
        setQuota(list.quota);
        setSelected(list.items[0]?.id ?? null);
      })
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, id]);

  useEffect(() => {
    let cancelled = false;
    savedJobApi
      .list(token)
      .then((list) => {
        if (cancelled) return;
        setJobs(list);
        const wanted = list.find((j) => j.id === jobId);
        // Đã gõ gì vào ô JD trong lúc chờ thì giữ nguyên.
        if (wanted) setJd((cur) => cur || wanted.jdText);
      })
      .catch(() => undefined); // không tải được thì vẫn dán JD tay
    return () => {
      cancelled = true;
    };
  }, [token, jobId]);

  async function send(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const created = await resumeApi.createReview(token, id, jd);
      setReviews((prev) => [created, ...(prev ?? [])]);
      setSelected(created.id);
      setQuota((q) => q && { ...q, usedToday: q.usedToday + 1, remaining: Math.max(0, q.remaining - 1) });
    } catch (err) {
      setError(messageOf(err));
      // Hết lượt: khóa nút đến 0h (giữ kết quả cũ).
      if (err instanceof ApiError && err.status === 429) setQuota((q) => q && { ...q, usedToday: q.limit, remaining: 0 });
    } finally {
      setSending(false);
    }
  }

  const back = (
    <Link href={`/cv/${encodeURIComponent(id)}`} className={BACK}>
      <Icon name="arrow_back" className="text-title-md" />
      Quay lại CV
    </Link>
  );

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-md">
        {back}
        <Alert tone="error">{loadError}</Alert>
      </div>
    );
  }
  if (!resume || !reviews || !quota) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-md">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const current = reviews.find((r) => r.id === selected) ?? null;
  const items = current?.items ?? [];
  const parts = splitHighlights(resume.text, items.map((i) => i.quote));
  const counts = CATEGORIES.map((c) => ({ ...c, n: items.filter((i) => i.category === c.key).length })).filter((c) => c.n > 0);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-2">
        {back}
        <h1 className="font-headline text-headline-lg text-on-surface">Góp ý CV</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          {resume.title} · AI chỉ ra câu nên sửa và gợi ý cách viết lại. Bấm “Xem trong CV” để tới câu đó.
        </p>
        {counts.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Số góp ý theo loại">
            {counts.map((c) => (
              <li key={c.key}>
                <Badge tone={c.tone}>{`${c.label} (${c.n})`}</Badge>
              </li>
            ))}
          </ul>
        )}
      </header>

      <div className="grid gap-gutter-lg lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card aria-labelledby="chu-cv-gop-y" className="order-2 lg:order-1 lg:self-start">
          <h2 id="chu-cv-gop-y" className="border-b border-outline px-gutter-lg py-gutter-md font-title text-title-md text-on-surface">
            Chữ trong CV
          </h2>
          <p className="whitespace-pre-wrap px-gutter-lg py-gutter-md font-body text-body-md text-on-surface">
            {parts.map((p, i) =>
              p.item === null ? (
                <span key={i}>{p.text}</span>
              ) : (
                <mark
                  key={i}
                  ref={(el) => {
                    const n = p.item as number;
                    if (el) marks.current.set(n, el);
                    else marks.current.delete(n);
                  }}
                  className={cn('rounded-sm px-0.5', CATEGORY[items[p.item].category].mark)}
                >
                  {p.text}
                </mark>
              ),
            )}
          </p>
        </Card>

        <div className="order-1 flex flex-col gap-gutter-md lg:order-2">
          <Card className="p-gutter-lg">
            <form onSubmit={(e) => void send(e)} className="flex flex-col gap-gutter-sm" noValidate>
              <SavedJobSelect jobs={jobs} text={jd} onPick={setJd} />
              <TextArea
                label="Dán JD (không bắt buộc)"
                hint="Có JD thì AI chỉ thêm chỗ CV chưa khớp với vị trí."
                value={jd}
                maxLength={MAX_JD}
                rows={4}
                onChange={(e) => setJd(e.target.value)}
              />
              <Button type="submit" loading={sending} disabled={quota.remaining <= 0}>
                <Icon name="auto_awesome" className="text-title-md" />
                Góp ý CV
              </Button>
              <p className="font-body text-body-sm text-on-surface-variant">
                {`Còn ${quota.remaining}/${quota.limit} lượt góp ý hôm nay`}
              </p>
              {error && <Alert tone="error">{error}</Alert>}
            </form>
          </Card>

          {reviews.length > 1 && (
            <div className="flex flex-col gap-1">
              <label htmlFor={historyId} className="font-label text-label-lg text-on-surface">
                Lần góp ý
              </label>
              <select id={historyId} value={selected ?? ''} onChange={(e) => setSelected(e.target.value)} className={SELECT}>
                {reviews.map((r) => (
                  <option key={r.id} value={r.id}>
                    {`${formatDate(r.createdAt)}${r.jdText ? ' · có JD' : ''}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {current ? (
            <section aria-label="Kết quả góp ý" className="flex flex-col gap-gutter-sm">
              {current.summary && <p className="font-body text-body-md text-on-surface">{current.summary}</p>}
              {items.length === 0 && <p className="font-body text-body-md text-on-surface-variant">AI không thấy câu nào cần sửa.</p>}
              {items.map((item, i) => (
                <article key={i} className="flex flex-col gap-2 rounded-lg border border-outline bg-surface-container p-gutter-md">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={CATEGORY[item.category].tone}>{CATEGORY[item.category].label}</Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => marks.current.get(i)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                    >
                      Xem trong CV
                    </Button>
                  </div>
                  <blockquote className="border-l-2 border-outline pl-2 font-body text-body-md italic text-on-surface-variant">
                    {item.quote}
                  </blockquote>
                  <p className="font-body text-body-md text-on-surface">{item.problem}</p>
                  <p className="font-body text-body-md text-on-surface">
                    <span className="font-label text-label-lg">Gợi ý viết lại: </span>
                    {item.suggestion}
                  </p>
                </article>
              ))}
            </section>
          ) : (
            <EmptyState inline icon="rate_review" title="Chưa có góp ý nào">
              Bấm “Góp ý CV” để AI đọc CV và chỉ ra câu nên sửa.
            </EmptyState>
          )}
        </div>
      </div>
    </div>
  );
}
