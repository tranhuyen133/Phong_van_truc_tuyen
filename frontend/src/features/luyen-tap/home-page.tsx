'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { practiceApi, type Quota, type SessionSummary } from '@/lib/api';
import { givenName, messageOf } from './format';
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

  useEffect(() => {
    let cancelled = false;
    Promise.all([practiceApi.list(session.token), practiceApi.quota(session.token)])
      .then(([l, q]) => {
        if (cancelled) return;
        setRecent(l.slice(0, 5));
        setQuota(q);
      })
      .catch((err: unknown) => !cancelled && setError(messageOf(err)));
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

      {error && <Alert tone="error">{error}</Alert>}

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
