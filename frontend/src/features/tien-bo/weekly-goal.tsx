'use client';

import { useEffect, useState } from 'react';
import { progressApi, type Activity } from '@/lib/api';

/** Mục tiêu cố định cho mọi người (spec goc-luyen-tap). */
const GOAL = 4;

/** Số buổi từ thứ Hai tới hôm nay. Ngày cuối danh sách là hôm nay theo giờ Việt Nam (backend tính sẵn). */
export function weekCount(days: Activity['days']): number {
  const today = days[days.length - 1]?.date;
  if (!today) return 0;
  const t = new Date(`${today}T00:00:00Z`);
  const sinceMonday = (t.getUTCDay() + 6) % 7;
  const monday = new Date(t.getTime() - sinceMonday * 86_400_000).toISOString().slice(0, 10);
  return days.filter((d) => d.date >= monday).reduce((n, d) => n + d.count, 0);
}

/** Thẻ ở thanh bên. Là phần phụ: tải lỗi thì ẩn. */
export function WeeklyGoal({ token }: { token: string }) {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    progressApi
      .activity(token)
      .then((a) => !cancelled && setCount(weekCount(a.days)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (count === null) return null;
  const done = Math.min(count, GOAL);
  return (
    <div className="flex flex-col gap-1 rounded-md border border-accent bg-accent-container p-gutter-md text-on-accent-container">
      <p className="font-label text-label-sm">Mục tiêu tuần này</p>
      <p className="font-body text-body-sm">
        {count}/{GOAL} buổi luyện đã xong
      </p>
      <div
        role="progressbar"
        aria-label="Mục tiêu tuần này"
        aria-valuemin={0}
        aria-valuemax={GOAL}
        aria-valuenow={done}
        aria-valuetext={`${count} trên ${GOAL} buổi`}
        className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-container"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${(done / GOAL) * 100}%` }} />
      </div>
    </div>
  );
}
