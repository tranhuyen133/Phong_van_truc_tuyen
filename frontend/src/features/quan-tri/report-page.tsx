'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { adminApi, type AdminReport } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { csvFileName, MAX_RANGE_DAYS, presetRange, rangeDays, reportCsv, vnToday, type ReportPreset } from './bao-cao-format';

const PRESETS: { value: ReportPreset; label: string }[] = [
  { value: '7d', label: '7 ngày qua' },
  { value: '30d', label: '30 ngày qua' },
  { value: 'month', label: 'Tháng này' },
  { value: 'custom', label: 'Tự chọn' },
];
const BACK = 'inline-flex items-center gap-1 font-label text-label-lg text-primary-text hover:underline';
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const num = (n: number) => n.toLocaleString('vi-VN');
const usd = (n: number) => `${n.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 4 })} USD`;
const short = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const isRealDay = (d: string) => DAY.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;

/** Lỗi của khoảng tự chọn (cùng luật với server), không có lỗi thì null. */
function rangeError(from: string, to: string, today: string): string | null {
  if (!isRealDay(from) || !isRealDay(to)) return 'Chọn đủ hai ngày hợp lệ.';
  if (from > to) return 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.';
  if (to > today) return 'Ngày kết thúc không được quá hôm nay.';
  if (rangeDays(from, to) > MAX_RANGE_DAYS) return `Khoảng tối đa ${MAX_RANGE_DAYS} ngày.`;
  return null;
}

/** /quan-tri/bao-cao (FR-47, màn 41): báo cáo theo khoảng ngày giờ VN và xuất CSV. Chỉ ADMIN. */
export function ReportPage() {
  return <ProtectedPage role="ADMIN">{(s) => <ReportView token={s.token} />}</ProtectedPage>;
}

export function ReportView({ token }: { token: string }) {
  const [today] = useState(() => vnToday());
  const [preset, setPreset] = useState<ReportPreset>('30d');
  const [range, setRange] = useState(() => presetRange('30d', today));
  const [draft, setDraft] = useState(range);
  const [rangeErr, setRangeErr] = useState<string | null>(null);
  const [data, setData] = useState<AdminReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .report(token, range.from, range.to)
      .then((r) => !cancelled && setData(r))
      .catch((e: unknown) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, range]);

  function choose(p: ReportPreset) {
    setPreset(p);
    setRangeErr(null);
    if (p === 'custom') {
      setDraft(range);
      return;
    }
    setError(null);
    setRange(presetRange(p, today));
  }

  function applyCustom(e: FormEvent) {
    e.preventDefault();
    const err = rangeError(draft.from, draft.to, today);
    setRangeErr(err);
    if (err) return;
    setError(null);
    setRange({ ...draft });
  }

  function exportCsv() {
    if (!data) return;
    const url = URL.createObjectURL(new Blob([reportCsv(data)], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = csvFileName(data);
    a.click();
    // Thu hồi ở nhịp sau: thu hồi ngay sau click có thể làm trình duyệt hủy lượt tải.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  const shown = data && data.from === range.from && data.to === range.to ? data : null;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link href="/quan-tri" className={BACK}>
            <Icon name="arrow_back" className="text-title-md" />
            Quay lại Quản trị
          </Link>
          <h1 className="font-headline text-headline-lg text-on-surface">Báo cáo theo khoảng ngày</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Số buổi, tỷ lệ hoàn thành, chi phí AI và người hoạt động theo ngày giờ Việt Nam. Chỉ có số tổng.
          </p>
        </div>
        <Button variant="secondary" onClick={exportCsv} disabled={!shown}>
          <Icon name="download" className="text-title-md" />
          Xuất CSV
        </Button>
      </div>

      <div className="flex flex-col gap-gutter-sm">
        <SegmentedControl label="Khoảng ngày" options={PRESETS} value={preset} onChange={choose} />
        {preset === 'custom' && (
          <form onSubmit={applyCustom} noValidate className="flex flex-col gap-gutter-sm sm:flex-row sm:items-end">
            <TextField
              label="Từ ngày"
              type="date"
              value={draft.from}
              max={today}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            />
            <TextField
              label="Đến ngày"
              type="date"
              value={draft.to}
              max={today}
              onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
            />
            <Button type="submit">Xem</Button>
          </form>
        )}
        {rangeErr && <Alert tone="error">{rangeErr}</Alert>}
        <p className="font-body text-body-sm text-on-surface-variant">{`Từ ${short(range.from)}/${range.from.slice(0, 4)} đến ${short(range.to)}/${range.to.slice(0, 4)}`}</p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {!shown && !error && (
        <div className="flex flex-col gap-gutter-md" aria-label="Đang tải">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      )}
      {shown && <ReportBody data={shown} />}
    </div>
  );
}

function ReportBody({ data }: { data: AdminReport }) {
  const t = data.totals;
  const stats = [
    { label: 'Số buổi', value: num(t.sessions), note: `${num(data.days.length)} ngày` },
    { label: 'Tỷ lệ hoàn thành', value: `${t.completionRate.toLocaleString('vi-VN')}%`, note: `${num(t.completed)}/${num(t.sessions)} buổi hoàn thành` },
    { label: 'Chi phí AI', value: usd(t.aiCostUsd), note: 'Mọi lời gọi AI' },
    { label: 'Người hoạt động', value: num(t.activeUsers), note: 'Có ít nhất 1 buổi' },
  ];
  const max = Math.max(1, ...data.days.map((d) => d.sessions));
  const wide = data.days.length > 31;

  return (
    <>
      <dl aria-label="Chỉ số tổng" className="grid grid-cols-2 gap-gutter-md lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="flex flex-col gap-1 p-gutter-md">
            <dt className="font-label text-label-lg text-on-surface-variant">{s.label}</dt>
            <dd className="font-headline text-headline-md text-on-surface">{s.value}</dd>
            <dd className="font-body text-body-sm text-on-surface-variant">{s.note}</dd>
          </Card>
        ))}
      </dl>

      <Card className="flex flex-col gap-gutter-md p-gutter-lg">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-title text-title-md text-on-surface">Số buổi theo ngày</h2>
          <p className="flex items-center gap-gutter-md font-label text-label-sm text-on-surface-variant">
            <span className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="size-3 rounded-sm bg-primary" />
              Hoàn thành
            </span>
            <span className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="size-3 rounded-sm bg-accent" />
              Chưa hoàn thành
            </span>
          </p>
        </div>
        {t.sessions === 0 ? (
          <EmptyState icon="bar_chart" inline>
            Không có buổi nào trong khoảng này.
          </EmptyState>
        ) : (
          // Điện thoại và khoảng dài: cuộn ngang trong khung, trang không cuộn ngang.
          <div className="overflow-x-auto">
            <ul aria-label="Số buổi theo ngày" className="flex h-48 w-full min-w-max items-end gap-1">
              {data.days.map((d) => {
                const label = `${short(d.day)}: ${d.sessions} buổi, ${d.completed} hoàn thành`;
                const open = d.sessions - d.completed;
                return (
                  <li key={d.day} aria-label={label} title={label} className={cn('flex h-full flex-col items-center justify-end gap-1', wide ? 'w-2' : 'min-w-6 max-w-16 flex-1')}>
                    {!wide && <span className="font-label text-label-sm text-on-surface-variant">{d.sessions > 0 ? d.sessions : ''}</span>}
                    {d.sessions > 0 ? (
                      <span aria-hidden="true" className="flex w-full flex-col overflow-hidden rounded-sm" style={{ height: `${(d.sessions / max) * 70}%` }}>
                        <span className="w-full bg-accent" style={{ flexGrow: open }} />
                        <span className="w-full bg-primary" style={{ flexGrow: d.completed }} />
                      </span>
                    ) : (
                      <span aria-hidden="true" className="h-0.5 w-full rounded-sm bg-surface-container-low" />
                    )}
                    {!wide && (
                      <span aria-hidden="true" className="font-label text-label-sm text-on-surface-variant">
                        {Number(d.day.slice(8, 10))}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Card>

      <Card className="flex flex-col">
        <h2 id="bang-theo-ngay" className="border-b border-outline px-gutter-lg py-gutter-md font-title text-title-md text-on-surface">
          Theo ngày
        </h2>
        <div className="max-h-96 overflow-auto">
          <table aria-labelledby="bang-theo-ngay" className="w-full whitespace-nowrap text-left">
            <thead className="sticky top-0 bg-surface-container-low">
              <tr className="font-label text-label-lg text-on-surface-variant">
                <th scope="col" className="px-gutter-lg py-2">Ngày</th>
                <th scope="col" className="px-gutter-md py-2 text-right">Số buổi</th>
                <th scope="col" className="px-gutter-md py-2 text-right">Hoàn thành</th>
                <th scope="col" className="px-gutter-md py-2 text-right">Chi phí AI</th>
                <th scope="col" className="px-gutter-lg py-2 text-right">Người hoạt động</th>
              </tr>
            </thead>
            <tbody className="font-body text-body-md text-on-surface">
              {[...data.days].reverse().map((d) => (
                <tr key={d.day} className="border-t border-outline">
                  <th scope="row" className="px-gutter-lg py-2 font-normal">{`${short(d.day)}/${d.day.slice(0, 4)}`}</th>
                  <td className="px-gutter-md py-2 text-right">{num(d.sessions)}</td>
                  <td className="px-gutter-md py-2 text-right">{num(d.completed)}</td>
                  <td className="px-gutter-md py-2 text-right">{usd(d.aiCostUsd)}</td>
                  <td className="px-gutter-lg py-2 text-right">{num(d.activeUsers)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
