'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Heatmap } from '@/components/ui/heatmap';
import { Icon } from '@/components/ui/icon';
import { LineChart, SWATCH } from '@/components/ui/line-chart';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/components/ui/cn';
import { progressApi, type Activity, type Progress } from '@/lib/api';
import { formatScore, levelLabel, messageOf } from '../luyen-tap/format';
import { dayMonth, duration, fullDate, signed, toneAt } from './format';

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/** /tien-bo — Stitch #15 "Tiến bộ": điểm từng tiêu chí qua các buổi, lịch luyện tập, mạnh/yếu, lịch sử (spec tien-bo). */
export function ProgressPage() {
  return <ProtectedPage>{(s) => <View session={s} />}</ProtectedPage>;
}

function View({ session }: { session: AppSession }) {
  const [data, setData] = useState<Progress | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState<{ trackId?: string; limit: number }>({ limit: 8 });

  useEffect(() => {
    let cancelled = false;
    progressApi
      .get(session.token, query)
      .then((p) => !cancelled && setData(p))
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token, query]);

  useEffect(() => {
    let cancelled = false;
    progressApi
      .activity(session.token)
      .then((a) => !cancelled && setActivity(a))
      .catch(() => undefined); // Lịch nhiệt là phần phụ: lỗi thì ẩn, không chặn trang.
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  const empty = data !== null && data.points.length === 0;
  const trackId = data?.track?.id;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Tiến bộ luyện tập</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Theo dõi điểm từng tiêu chí qua các buổi, nhịp luyện tập hằng ngày và kỹ năng cần ưu tiên.
          </p>
        </div>
        {!empty && (
          <Link href="/luyen-tap/thiet-lap" className={`${LINK} shrink-0 bg-primary text-on-primary`}>
            <Icon name="play_arrow" className="text-title-md" />
            Bắt đầu buổi luyện mới
          </Link>
        )}
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!data ? (
        !error && <Skeleton className="h-80 w-full" />
      ) : empty ? (
        <Card className="flex flex-col items-center gap-gutter-md p-gutter-xl text-center">
          <Icon name="trending_up" className="text-display-lg text-primary" />
          <p className="font-body text-body-md text-on-surface-variant">
            Bạn chưa có buổi hỏi đáp nào được chấm. Luyện một buổi để bắt đầu theo dõi tiến bộ.
            <br />
            Trang này theo dõi các buổi hỏi đáp; kết quả vòng code xem ở trang nhận xét của từng buổi.
          </p>
          <Link href="/luyen-tap/thiet-lap" className={`${LINK} bg-primary text-on-primary`}>
            Bắt đầu buổi luyện
          </Link>
        </Card>
      ) : (
        <>
          <ChartCard
            data={data}
            limit={query.limit}
            onTrack={(id) => setQuery({ trackId: id, limit: query.limit })}
            onLimit={(limit) => setQuery({ trackId, limit })}
          />
          {activity && activity.totalSessions > 0 && <ActivityCard activity={activity} />}
          <StrengthCards data={data} />
          <History data={data} />
        </>
      )}
    </div>
  );
}

function ChartCard({
  data,
  limit,
  onTrack,
  onLimit,
}: {
  data: Progress;
  limit: number;
  onTrack: (id: string) => void;
  onLimit: (limit: number) => void;
}) {
  const { points, criteria, summary } = data;
  const series = criteria.map((c, i) => ({
    key: c.key,
    name: c.name,
    tone: toneAt(i),
    values: points.map((p) => p.scores[c.key] ?? null),
  }));
  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-col gap-gutter-sm md:flex-row md:items-start md:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-on-surface">
            Điểm {criteria.length} tiêu chí theo thời gian
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            {data.track?.nameVi} · {points.length} buổi gần nhất
            {summary.latestAverage !== null && <> · Trung bình buổi gần nhất {formatScore(summary.latestAverage)}/4</>}
          </p>
        </div>
        {data.practicedTracks.length > 1 && data.track && (
          <SegmentedControl
            label="Vị trí"
            value={data.track.id}
            onChange={onTrack}
            options={data.practicedTracks.map((t) => ({ value: t.id, label: t.nameVi }))}
          />
        )}
      </div>

      {points.length < 2 && (
        <Alert tone="info">Mới có 1 buổi được chấm: cần ít nhất 2 buổi để thấy xu hướng.</Alert>
      )}

      <LineChart
        title={`Điểm từng tiêu chí theo buổi, ${data.track?.nameVi ?? ''}`}
        labels={points.map((p) => dayMonth(p.date))}
        series={series}
        format={(v) => formatScore(v)}
      />

      <div className="flex flex-col gap-gutter-sm border-t border-outline pt-gutter-md md:flex-row md:items-center md:justify-between">
        <ul aria-label="Chú thích tiêu chí" className="flex flex-wrap gap-x-gutter-lg gap-y-2">
          {criteria.map((c, i) => {
            const s = summary.perCriterion.find((x) => x.key === c.key);
            const tone = toneAt(i);
            return (
              <li key={c.key} className="flex items-center gap-2 font-body text-body-sm text-on-surface">
                <span aria-hidden="true" className={cn('h-1 w-4 rounded-full', SWATCH[tone])} />
                <span>{c.name}</span>
                {s?.latest !== null && s?.latest !== undefined && (
                  <span className="font-mono text-mono-sm">{s.latest}/4</span>
                )}
                {s?.change !== null && s?.change !== undefined && points.length > 1 && (
                  <span
                    className={cn(
                      'font-mono text-mono-sm',
                      s.change > 0 ? 'text-on-success-container' : s.change < 0 ? 'text-on-error-container' : 'text-on-surface-variant',
                    )}
                  >
                    {signed(s.change)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={() => onLimit(limit === 8 ? 30 : 8)}
          className="self-start font-label text-label-lg text-primary-text md:self-auto"
        >
          {limit === 8 ? 'Xem 30 buổi' : 'Xem 8 buổi'}
        </button>
      </div>
    </Card>
  );
}

function ActivityCard({ activity }: { activity: Activity }) {
  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-md text-on-surface">Lịch các ngày đã luyện</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          {activity.totalSessions} buổi trong 20 tuần · Chuỗi hiện tại {activity.currentStreak} ngày · Dài nhất{' '}
          {activity.longestStreak} ngày
        </p>
      </div>
      <Heatmap label="Các ngày đã luyện trong 20 tuần" days={activity.days} />
    </Card>
  );
}

function StrengthCards({ data }: { data: Progress }) {
  const name = (key: string | null) => data.criteria.find((c) => c.key === key)?.name;
  const { strongest, weakest, latestStrengths, latestImprovements } = data.summary;
  return (
    <div className="grid gap-gutter-md md:grid-cols-2">
      <section aria-labelledby="diem-manh" className="rounded-lg border border-outline bg-surface-container p-gutter-lg">
        <div className="flex items-center justify-between gap-2">
          <h2 id="diem-manh" className="font-headline text-headline-md text-on-surface">
            Điểm mạnh
          </h2>
          <Badge tone="success">Ổn định</Badge>
        </div>
        {strongest && (
          <p className="mt-2 font-body text-body-md text-on-surface">
            Cao nhất 3 buổi gần đây: <strong>{name(strongest)}</strong>
          </p>
        )}
        <ul className="mt-gutter-sm flex list-disc flex-col gap-1 pl-5 font-body text-body-md text-on-surface-variant marker:text-success">
          {latestStrengths.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>
      <section
        aria-labelledby="can-cai-thien"
        className="rounded-lg border border-outline-strong bg-accent-container p-gutter-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="can-cai-thien" className="font-headline text-headline-md text-on-accent-container">
            Cần cải thiện
          </h2>
          <Badge tone="accent">Ưu tiên tuần này</Badge>
        </div>
        {weakest && (
          <p className="mt-2 font-body text-body-md text-on-accent-container">
            Thấp nhất 3 buổi gần đây: <strong>{name(weakest)}</strong>
          </p>
        )}
        <ol className="mt-gutter-sm flex list-decimal flex-col gap-1 pl-5 font-body text-body-md text-on-accent-container">
          {latestImprovements.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function History({ data }: { data: Progress }) {
  const rows = [...data.points].reverse();
  return (
    <section aria-labelledby="lich-su" className="flex flex-col gap-gutter-md">
      <div className="flex items-baseline justify-between">
        <h2 id="lich-su" className="font-headline text-headline-md text-on-surface">
          Lịch sử buổi luyện
        </h2>
        <span className="font-body text-body-sm text-on-surface-variant">{rows.length} buổi gần nhất</span>
      </div>
      <Card>
        <div
          aria-hidden="true"
          className="hidden grid-cols-[1fr_1.5fr_1fr_1fr_auto] gap-gutter-md border-b border-outline px-gutter-md py-2 font-label text-label-sm text-on-surface-variant md:grid"
        >
          <span>Ngày</span>
          <span>Vị trí</span>
          <span>Điểm</span>
          <span>Thời lượng</span>
          <span className="w-16 text-right">Thao tác</span>
        </div>
        <ul className="divide-y divide-outline">
          {rows.map((p) => (
            <li
              key={p.sessionId}
              className="grid grid-cols-2 items-center gap-x-gutter-md gap-y-1 px-gutter-md py-3 md:grid-cols-[1fr_1.5fr_1fr_1fr_auto]"
            >
              <span className="font-mono text-mono-md text-on-surface">{fullDate(p.date)}</span>
              <span className="font-body text-body-sm text-on-surface md:order-none">
                {data.track?.nameVi} · {levelLabel(p.level)}
              </span>
              <span>
                <Badge tone={p.averageScore >= 3 ? 'success' : p.averageScore >= 2 ? 'accent' : 'error'}>
                  <span className="font-mono text-mono-sm">{formatScore(p.averageScore)}/4</span>
                </Badge>
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant">{duration(p.durationSec)}</span>
              <Link
                href={`/luyen-tap/${p.sessionId}/nhan-xet`}
                aria-label={`Xem nhận xét buổi ${fullDate(p.date)}`}
                className="col-span-2 justify-self-start rounded-md border border-outline px-3 py-1 font-label text-label-lg text-on-surface md:col-span-1 md:w-16 md:justify-self-end md:text-center"
              >
                Xem
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
