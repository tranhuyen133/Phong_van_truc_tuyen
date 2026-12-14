'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { LineChart } from '@/components/ui/line-chart';
import { practiceApi, progressApi, type Progress, type Quota, type SessionSummary } from '@/lib/api';
import { dayMonth, signed } from '../tien-bo/format';
import { formatScore, givenName, messageOf } from './format';
import { ResendVerification } from '../tai-khoan/resend-verification';
import { SessionRow } from './session-list';

/**
 * /trang-chu — Stitch "Trang chủ người tìm việc". Ở tính năng 1: lời chào, nút bắt đầu, hạn mức hôm nay,
 * 5 buổi gần nhất. Biểu đồ tiến bộ, CV, gói dịch vụ để các tính năng sau (spec buoi-luyen-chu).
 */
export function HomePage() {
  return (
    <ProtectedPage>
      {(s) => <Home session={s} />}
    </ProtectedPage>
  );
}

function Home({ session }: { session: AppSession }) {
  const [recent, setRecent] = useState<SessionSummary[] | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([practiceApi.list(session.token), practiceApi.quota(session.token)])
      .then(([l, q]) => {
        if (cancelled) return;
        setRecent(l.slice(0, 5));
        setQuota(q);
      })
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    // Thẻ tiến bộ là phần phụ: lỗi thì ẩn thẻ, không báo lỗi cả trang.
    progressApi
      .get(session.token, { limit: 8 })
      .then((p) => !cancelled && setProgress(p))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-gutter-lg">
      <section className="flex flex-col gap-gutter-md rounded-lg border border-outline-strong bg-accent p-gutter-lg md:p-gutter-xl">
        <Badge tone="neutral" className="self-start border border-outline-strong bg-surface-container text-on-surface">
          Không áp lực · Có nhận xét từng tiêu chí
        </Badge>
        <h1 className="font-display text-display-lg-mobile text-on-accent md:text-display-lg">
          Chào {givenName(session.user.name)}, hôm nay luyện gì?
        </h1>
        <p className="max-w-2xl font-body text-body-lg text-on-accent">
          Một buổi khoảng 15–20 phút: AI hỏi như người phỏng vấn thật, hỏi tiếp khi bạn trả lời chưa rõ, rồi chấm theo thang 1–4.
        </p>
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center">
          <Link
            href="/luyen-tap/thiet-lap"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary px-6 font-label text-label-lg text-on-primary"
          >
            <Icon name="play_arrow" className="text-title-md" />
            Bắt đầu buổi luyện mới
          </Link>
          {quota && (
            <span className="font-body text-body-sm text-on-accent">
              {quota.remaining > 0
                ? `Còn ${quota.remaining}/${quota.limit} buổi hôm nay`
                : `Đã dùng hết ${quota.limit}/${quota.limit} buổi hôm nay, quay lại sau 0h`}
            </span>
          )}
        </div>
      </section>

      {!session.user.emailVerified && (
        <section
          aria-label="Xác minh email"
          className="flex flex-col gap-gutter-sm rounded-lg border border-outline-strong bg-accent-container p-gutter-lg text-on-accent-container"
        >
          <h2 className="font-headline text-title-md">Xác minh email để bắt đầu luyện</h2>
          <p className="font-body text-body-md">
            Bấm link mình đã gửi tới <strong>{session.user.email}</strong>. Chưa xác minh thì chưa tạo được buổi luyện: cách này
            giữ chi phí AI cho người dùng thật.
          </p>
          <ResendVerification email={session.user.email} />
        </section>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      {progress && progress.points.length > 0 && <ProgressCard progress={progress} />}

      <section aria-labelledby="gan-day" className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between">
          <h2 id="gan-day" className="font-headline text-headline-md text-on-surface">
            Buổi luyện gần đây
          </h2>
          <Link href="/luyen-tap" className="font-label text-label-lg text-primary-text">
            Xem tất cả
          </Link>
        </div>
        {!recent ? (
          !error && <Skeleton className="h-48 w-full" />
        ) : recent.length === 0 ? (
          <Card className="p-gutter-lg font-body text-body-md text-on-surface-variant">
            Chưa có buổi nào. Luyện buổi đầu tiên để xem AI nhận xét bạn ra sao.
          </Card>
        ) : (
          <Card>
            <ul className="divide-y divide-outline">
              {recent.map((s) => (
                <SessionRow key={s.id} item={s} />
              ))}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}

function ProgressCard({ progress }: { progress: Progress }) {
  const { points, summary } = progress;
  const change =
    summary.latestAverage !== null && summary.firstAverage !== null && points.length > 1
      ? summary.latestAverage - summary.firstAverage
      : null;
  return (
    <section aria-labelledby="tien-bo-gan-day" className="rounded-lg border border-outline bg-surface-container p-gutter-lg">
      <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 id="tien-bo-gan-day" className="font-headline text-headline-md text-on-surface">
            Tiến bộ {points.length} buổi gần nhất
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {progress.track?.nameVi} · Điểm trung bình buổi gần nhất{' '}
            <span className="font-mono text-mono-md text-on-surface">{formatScore(summary.latestAverage ?? 0)}/4</span>
            {change !== null && <> ({signed(change)} so với buổi đầu)</>}
          </p>
        </div>
        <Link href="/tien-bo" className="shrink-0 font-label text-label-lg text-primary-text">
          Xem tiến bộ
        </Link>
      </div>
      <LineChart
        className="mt-gutter-md"
        title="Điểm trung bình theo buổi"
        labels={points.map((p) => dayMonth(p.date))}
        series={[{ key: 'tb', name: 'Điểm trung bình', tone: 'primary', values: points.map((p) => p.averageScore) }]}
        format={(v) => formatScore(v)}
      />
    </section>
  );
}
