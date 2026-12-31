'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Heatmap } from '@/components/ui/heatmap';
import { Icon } from '@/components/ui/icon';
import { LineChart } from '@/components/ui/line-chart';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { progressApi, type Activity, type Progress } from '@/lib/api';
import { DESIGN_SLUG, formatScore, levelLabel, messageOf } from '../luyen-tap/format';
import { CriteriaLegend } from './criteria-legend';
import { dayMonth, duration, fullDate, toneAt } from './format';

const LINK = 'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 font-label text-label-lg';

/** Loại buổi để lọc. DESIGN là buổi hỏi đáp của vị trí "Thiết kế hệ thống". Không gộp: mỗi loại chấm theo tiêu chí riêng. */
type Kind = 'VERBAL' | 'CODE' | 'DESIGN';

const KINDS: { value: Kind; label: string; empty: string; tone: BadgeTone }[] = [
  { value: 'VERBAL', label: 'Hỏi đáp', empty: 'hỏi đáp', tone: 'neutral' },
  { value: 'CODE', label: 'Viết code', empty: 'vòng code', tone: 'primary' },
  { value: 'DESIGN', label: 'Thiết kế hệ thống', empty: 'thiết kế hệ thống', tone: 'accent' },
];
const kindOfTrack = (slug: string | undefined): Kind => (slug === DESIGN_SLUG ? 'DESIGN' : 'VERBAL');
/** Vị trí gần nhất thuộc loại hỏi đáp hoặc thiết kế hệ thống. */
const latestOf = (tracks: Progress['practicedTracks'], kind: Kind) => tracks.find((t) => kindOfTrack(t.slug) === kind);
const kindInfo = (kind: Kind) => KINDS.find((k) => k.value === kind) ?? KINDS[0];

type Track = Progress['practicedTracks'][number];

/** /tien-bo — Stitch #15 "Tiến bộ": điểm từng tiêu chí qua các buổi, lịch luyện tập, mạnh/yếu, lịch sử (spec tien-bo, goc-luyen-tap). */
export function ProgressPage() {
  return <ProtectedPage>{(s) => <View session={s} />}</ProtectedPage>;
}

function View({ session }: { session: AppSession }) {
  const [data, setData] = useState<Progress | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState<{ trackId?: string; limit: number; mode?: 'CODE' }>({ limit: 8 });
  /** Loại người dùng đã chọn; null = theo buổi gần nhất. */
  const [picked, setPicked] = useState<Kind | null>(null);
  /** Bản đọc được trong lời gọi API đang chờ: người dùng có thể chọn loại trước khi dữ liệu về. */
  const pickedRef = useRef<Kind | null>(null);
  /** Các vị trí đã có buổi hỏi đáp được chấm (gồm Thiết kế hệ thống), mới nhất trước; null = chưa tải được. */
  const [verbalTracks, setVerbalTracks] = useState<Track[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    progressApi
      .get(session.token, query)
      .then((p) => {
        if (cancelled) return;
        if (query.mode !== 'CODE') {
          setVerbalTracks(p.practicedTracks);
          const want = pickedRef.current;
          // Chỉ đổi ở lần tải chưa chỉ định vị trí, nên không bao giờ tải lặp.
          const target = want && !query.trackId && kindOfTrack(p.track?.slug) !== want ? latestOf(p.practicedTracks, want) : undefined;
          if (target) {
            setQuery({ trackId: target.id, limit: query.limit });
            return;
          }
        }
        setData(p);
      })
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

  const kind: Kind = picked ?? kindOfTrack(data?.track?.slug);
  const design = latestOf(verbalTracks ?? [], 'DESIGN');
  const positions = kind === 'CODE' ? (data?.practicedTracks ?? []) : (verbalTracks ?? []).filter((t) => t !== design);
  // Đã có danh sách vị trí hỏi đáp nên biết ngay loại nào trống, khỏi gọi API.
  const nothing = data !== null && ((kind === 'DESIGN' && !design) || (kind === 'VERBAL' && positions.length === 0));
  const empty = nothing || (data !== null && data.points.length === 0);
  const trackId = data?.track?.id;

  function choose(next: Kind) {
    if (next === picked || (data && next === kind)) return;
    setPicked(next);
    pickedRef.current = next;
    setError(null);
    const limit = query.limit;
    if (next === 'CODE') {
      setData(null);
      setQuery({ limit, mode: 'CODE' });
      return;
    }
    if (!verbalTracks) {
      // Chưa biết có những vị trí nào. Lần tải đầu còn chạy thì chờ nó; đã bị thay bằng vòng code hoặc bị lỗi thì tải lại.
      if (query.mode !== 'CODE' && !error) return;
      setData(null);
      setQuery({ limit });
      return;
    }
    const target = latestOf(verbalTracks, next);
    if (!target) return;
    setData(null);
    setQuery({ trackId: target.id, limit });
  }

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

      <div className="self-start">
        <SegmentedControl
          label="Loại buổi"
          value={kind}
          onChange={choose}
          options={KINDS.map(({ value, label }) => ({ value, label }))}
        />
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!data ? (
        !error && <Skeleton className="h-80 w-full" />
      ) : empty ? (
        <Card className="flex flex-col items-center gap-gutter-md p-gutter-xl text-center">
          <Icon name="trending_up" className="text-display-lg text-primary" />
          <p className="font-body text-body-md text-on-surface-variant">
            Bạn chưa có buổi {kindInfo(kind).empty} nào được chấm. Luyện một buổi để bắt đầu theo dõi tiến bộ.
          </p>
          <Link href="/luyen-tap/thiet-lap" className={`${LINK} bg-primary text-on-primary`}>
            Bắt đầu buổi luyện
          </Link>
        </Card>
      ) : (
        <>
          <ChartCard
            data={data}
            tracks={kind === 'DESIGN' ? [] : positions}
            limit={query.limit}
            onTrack={(id) => setQuery({ ...query, trackId: id })}
            onLimit={(limit) => setQuery({ ...query, trackId, limit })}
          />
          {activity && activity.totalSessions > 0 && <ActivityCard activity={activity} />}
          <StrengthCards data={data} />
          <History data={data} kind={kind} />
        </>
      )}
    </div>
  );
}

function ChartCard({
  data,
  tracks,
  limit,
  onTrack,
  onLimit,
}: {
  data: Progress;
  /** Các vị trí để đổi; dưới 2 thì không hiện nút. */
  tracks: Track[];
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
        {tracks.length > 1 && data.track && (
          <SegmentedControl
            label="Vị trí"
            value={data.track.id}
            onChange={onTrack}
            options={tracks.map((t) => ({ value: t.id, label: t.nameVi }))}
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
        <CriteriaLegend data={data} />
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

function History({ data, kind }: { data: Progress; kind: Kind }) {
  const { label, tone } = kindInfo(kind);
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
          className="hidden grid-cols-[1fr_1.2fr_1.8fr_1fr_1fr_auto] gap-gutter-md border-b border-outline px-gutter-md py-2 font-label text-label-sm text-on-surface-variant md:grid"
        >
          <span>Ngày</span>
          <span>Loại</span>
          <span>Vị trí</span>
          <span>Điểm</span>
          <span>Thời lượng</span>
          <span className="w-16 text-right">Thao tác</span>
        </div>
        <ul className="divide-y divide-outline">
          {rows.map((p) => (
            <li
              key={p.sessionId}
              className="grid grid-cols-2 items-center gap-x-gutter-md gap-y-1 px-gutter-md py-3 md:grid-cols-[1fr_1.2fr_1.8fr_1fr_1fr_auto]"
            >
              <span className="font-mono text-mono-md text-on-surface">{fullDate(p.date)}</span>
              <span>
                <Badge tone={tone}>{label}</Badge>
              </span>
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
