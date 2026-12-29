'use client';

import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty-state';
import { useCallback, useEffect, useId, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Skeleton } from '@/components/ui/skeleton';
import { adminApi, type AdminOrdersReport, type UsageReport } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { RevenueCard } from './revenue-card';
import { last12Months, monthLabel } from './thang';

const PURPOSE_LABEL = { TURN: 'Lượt hỏi', FEEDBACK: 'Chấm buổi' } as const;
/** Cùng mốc với email cảnh báo FR-23. */
const MOC_CANH_BAO = 80;

const money = (usd: number, minDigits: number) =>
  usd.toLocaleString('vi-VN', { minimumFractionDigits: minDigits, maximumFractionDigits: 2 });


/** /quan-tri — FR-20: chi phí AI tháng so với trần và số buổi mỗi ngày (spec quan-tri-chi-phi). Chỉ ADMIN. */
export function AdminPage() {
  return <ProtectedPage role="ADMIN">{(s) => <View session={s} />}</ProtectedPage>;
}

function View({ session }: { session: AppSession }) {
  const [month, setMonth] = useState<string | undefined>(undefined);
  /** Tháng hiện tại theo server (lần tải đầu), làm mốc cho danh sách 12 tháng. */
  const [currentMonth, setCurrentMonth] = useState<string | null>(null);
  const [data, setData] = useState<UsageReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Doanh thu là phần phụ: lỗi thì ẩn thẻ, không chặn phần chi phí. */
  const [revenue, setRevenue] = useState<AdminOrdersReport | null>(null);
  const monthId = useId();

  useEffect(() => {
    let cancelled = false;
    adminApi
      .orders(session.token, month)
      .then((r) => !cancelled && setRevenue(r))
      .catch(() => !cancelled && setRevenue(null));
    return () => {
      cancelled = true;
    };
  }, [session.token, month, attempt]);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .usage(session.token, month)
      .then((r) => {
        if (cancelled) return;
        setData(r);
        setCurrentMonth((c) => c ?? r.month);
      })
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
    return () => {
      cancelled = true;
    };
  }, [session.token, month, attempt]);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Quản trị</h1>
          <p className="font-body text-body-md text-on-surface-variant">Chi phí AI và số buổi luyện. Không có nội dung buổi của ai.</p>
          <Link href="/quan-tri/bao-cao" className="font-label text-label-lg text-primary-text hover:underline">
            Báo cáo theo khoảng ngày
          </Link>
          <Link href="/quan-tri/phong-van-vien" className="font-label text-label-lg text-primary-text hover:underline">
            Phỏng vấn viên
          </Link>
        </div>
        {currentMonth && (
          <div className="flex flex-col gap-1">
            <label htmlFor={monthId} className="font-label text-label-lg text-on-surface">
              Tháng
            </label>
            <select
              id={monthId}
              value={data?.month ?? currentMonth}
              onChange={(e) => {
                setError(null);
                setMonth(e.target.value);
              }}
              className="h-10 rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface"
            >
              {last12Months(currentMonth).map((m) => (
                <option key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="flex flex-col gap-gutter-md">
          <Alert tone="error">{error}</Alert>
          <div>
            <Button variant="secondary" onClick={retry}>
              Thử lại
            </Button>
          </div>
        </div>
      )}

      {!data && !error && (
        <div className="flex flex-col gap-gutter-md" aria-label="Đang tải">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      )}

      {data && (
        <>
          <CostCard data={data} />
          {revenue && revenue.month === data.month && <RevenueCard data={revenue} />}
          <SessionsCard data={data} />
        </>
      )}
    </div>
  );
}

function CostCard({ data }: { data: UsageReport }) {
  const tone = data.percent >= 100 ? 'error' : data.percent >= MOC_CANH_BAO ? 'warning' : 'normal';
  const bar = { normal: 'bg-primary', warning: 'bg-accent', error: 'bg-error' }[tone];

  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-title text-title-md text-on-surface">Chi phí AI {monthLabel(data.month).toLowerCase()}</h2>
        <Badge tone={data.aiEnabled ? 'success' : 'error'}>{data.aiEnabled ? 'AI đang bật' : 'AI đang tắt (AI_ENABLED=false)'}</Badge>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-headline text-headline-md text-on-surface">
          {money(data.spentUsd, 2)} / {money(data.budgetUsd, 0)} USD
        </p>
        <p className="font-label text-label-lg text-on-surface-variant">
          {data.percent.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Chi phí AI so với trần tháng"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.max(0, data.percent))}
        data-tone={tone}
        className="h-3 w-full overflow-hidden rounded-full bg-surface-container-low"
      >
        <div className={cn('h-full rounded-full', bar)} style={{ width: `${Math.min(100, Math.max(0, data.percent))}%` }} />
      </div>
      {tone === 'error' && <Alert tone="error">Đã chạm trần: tạo buổi mới đang trả 503 tới hết tháng.</Alert>}
      {tone === 'warning' && <Alert tone="warning">Đã dùng từ {MOC_CANH_BAO}% trần tháng.</Alert>}
      <dl className="grid gap-gutter-md sm:grid-cols-2">
        {data.byPurpose.map((p) => (
          <div key={p.purpose} className="flex items-center justify-between rounded-md border border-outline px-gutter-md py-3">
            <dt className="font-label text-label-lg text-on-surface">{PURPOSE_LABEL[p.purpose]}</dt>
            <dd className="text-right">
              <span className="block font-body text-body-md text-on-surface">{money(p.spentUsd, 2)} USD</span>
              <span className="block font-body text-body-sm text-on-surface-variant">{p.calls.toLocaleString('vi-VN')} lời gọi</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function SessionsCard({ data }: { data: UsageReport }) {
  const total = data.sessionsByDay.reduce((s, d) => s + d.count, 0);
  const max = Math.max(1, ...data.sessionsByDay.map((d) => d.count));

  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-title text-title-md text-on-surface">Số buổi mỗi ngày</h2>
        <p className="font-label text-label-lg text-on-surface-variant">{total.toLocaleString('vi-VN')} buổi trong tháng</p>
      </div>
      {total === 0 ? (
        <EmptyState icon="bar_chart" inline>
          Chưa có buổi nào trong tháng này.
        </EmptyState>
      ) : (
        // Điện thoại: cuộn ngang trong khung biểu đồ, trang không cuộn ngang.
        <div className="overflow-x-auto">
          <ul aria-label="Số buổi theo ngày" className="flex h-48 min-w-max items-end gap-1">
            {data.sessionsByDay.map((d) => {
              const label = `${d.day.slice(8, 10)}/${d.day.slice(5, 7)}: ${d.count} buổi`;
              return (
                <li key={d.day} aria-label={label} title={label} className="flex h-full w-6 flex-col items-center justify-end gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">{d.count > 0 ? d.count : ''}</span>
                  <span
                    aria-hidden="true"
                    className={cn('w-full rounded-sm', d.count > 0 ? 'bg-primary' : 'bg-surface-container-low')}
                    style={{ height: d.count > 0 ? `${(d.count / max) * 70}%` : '2px' }}
                  />
                  <span aria-hidden="true" className="font-label text-label-sm text-on-surface-variant">
                    {Number(d.day.slice(8, 10))}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}
